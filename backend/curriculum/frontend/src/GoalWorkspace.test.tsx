import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as api from "./api";
import { GoalWorkspace } from "./GoalWorkspace";
import { mergeStrand, placedGoals } from "./stage-goals";
import type { Document } from "./workflow-model";

const order = ["01-02", "03-04"];
const area = (id: string, name: string, texts: string[]) => ({
  type: "strand",
  id,
  name,
  "x-keep": id,
  stageOutcomes: [
    {
      stage: "01-02",
      outcomes: texts.map((text, i) => ({ id: `lo-${i + 1}`, text })),
    },
  ],
});
const pillar = {
  type: "strand",
  id: "eq",
  name: "Test pillér",
  subStrands: ["a", "b"],
};
const doc: Document = {
  curriculum: { id: "TEST", name: "Test" },
  vocabularies: {
    stages: {
      "01-02": { name: "Alapozó", yearGroups: [1, 2] },
      "03-04": { name: "Felfedezés", yearGroups: [3, 4] },
    },
  },
  entities: [
    pillar,
    area("a", "Első", ["Egy", "Kettő"]),
    area("b", "Második", ["Három"]),
    {
      type: "unit",
      id: "m",
      name: "Test modul",
      learningOutcomes: [
        { id: "lo-1", text: "Modulcél", supports: ["strand/a#lo-1"] },
      ],
    },
  ],
};
let server: { revision: number; entities: any[] };
let write: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  server = structuredClone({ revision: 3, entities: doc.entities });
  vi.spyOn(api, "read").mockImplementation(async (path: string) => {
    const id = path.match(/strand\/(\w+)\//)?.[1];
    return structuredClone(
      id
        ? {
            revision: server.revision,
            data: { entity: server.entities.find((e) => e.id === id) },
          }
        : doc,
    ) as any;
  });
  vi.spyOn(api, "revisionStates").mockImplementation(async () => ({
    revision: server.revision,
    data: Object.fromEntries(
      server.entities.map((e, index) => [
        `${e.type}/${e.id}`,
        {
          live: true,
          visibility: "public",
          latest_revision: index,
          live_revision: index,
          has_unpublished_changes:
            JSON.stringify(e) !== JSON.stringify(doc.entities[index]),
          changed_by: [],
          saved_at: null,
        },
      ]),
    ),
  }));
  write = vi
    .spyOn(api, "write")
    .mockImplementation(async (_path, _method, base, body: any) => {
      if (base !== server.revision) throw new api.ApiError(409, {});
      for (const entity of body.entities)
        server.entities = server.entities.map((e) =>
          e.id === entity.id && e.type === entity.type ? entity : e,
        );
      return { revision: ++server.revision, data: { code: "TEST" } } as any;
    });
  window.history.replaceState(null, "", "/?view=goals&tab=table");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function open() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <GoalWorkspace code="TEST" doc={doc} pillar="eq" stage="" go={vi.fn()} />
    </QueryClientProvider>,
  );
  await screen.findByRole("grid");
}
const cell = (row: number, column: number) =>
  document.querySelector<HTMLElement>(`[data-cell="${row}:${column}"]`)!;
const saved = (id: string) =>
  server.entities.find((e) => e.id === id).stageOutcomes[0].outcomes;
const save = () => fireEvent.keyDown(document, { key: "s", ctrlKey: true });

it("edits cells from the keyboard and saves both areas in one request", async () => {
  await open();
  cell(0, 0).focus();
  fireEvent.keyDown(cell(0, 0), { key: "Enter" });
  const field = screen.getByRole("textbox", { name: "Szakaszcél" });
  fireEvent.change(field, { target: { value: "Egy javítva" } });
  fireEvent.keyDown(field, { key: "Enter" });
  expect(cell(1, 0)).toHaveFocus();
  cell(2, 1).focus();
  fireEvent.keyDown(cell(2, 1), { key: "3" });
  expect(screen.getAllByText("Javított")).toHaveLength(2);
  save();
  await waitFor(() => expect(saved("a")[0].text).toBe("Egy javítva"));
  expect(write).toHaveBeenCalledTimes(1);
  expect(saved("a")[0].text).toBe("Egy javítva");
  expect(saved("b")[0]["x-bps-goalType"]).toBe("Practice");
  expect(server.entities.find((e) => e.id === "a")["x-keep"]).toBe("a");
});

it("publishes only the changed areas and does not ask for an audience", async () => {
  const publish = vi.spyOn(api, "publishDrafts").mockResolvedValue({
    revision: 5,
    data: {
      references: ["strand/b"],
      dependencies: [],
      shared_lessons: [],
      audiences: [],
      errors: [],
    },
  });
  vi.spyOn(api, "readPresence").mockRejectedValue(new Error("offline"));
  vi.spyOn(api, "revisionHistory").mockResolvedValue({ revision: 4, data: [] });
  await open();
  await screen.findByRole("button", { name: "Közzétéve" });
  cell(2, 1).focus();
  fireEvent.keyDown(cell(2, 1), { key: "3" });
  fireEvent.click(screen.getByRole("button", { name: "Közzététel…" }));
  const dialog = within(await screen.findByRole("dialog"));
  expect(write).toHaveBeenCalledTimes(1);
  expect(dialog.getAllByRole("checkbox")).toHaveLength(1);
  expect(dialog.getByRole("checkbox", { name: "Második" })).toBeChecked();
  expect(dialog.queryByRole("combobox")).toBeNull();
  await waitFor(() =>
    expect(publish.mock.calls[0].slice(2, 5)).toEqual([
      ["strand/b"],
      "internal",
      {},
    ]),
  );
});

it("pastes several spreadsheet cells and reports what was left out", async () => {
  await open();
  cell(1, 0).focus();
  fireEvent.paste(cell(1, 0), {
    clipboardData: {
      getData: (kind: string) =>
        kind === "text/plain" ? "Új kettő\t2\tjegyzet\nÚj három\tx\t\nsok" : "",
    },
  });
  expect(cell(1, 0)).toHaveTextContent("Új kettő");
  expect(cell(1, 1).querySelector("select")).toHaveValue("CanDo");
  expect(cell(1, 2)).toHaveTextContent("jegyzet");
  expect(cell(2, 0)).toHaveTextContent("Új három");
  expect(screen.getByText(/2 sor\. 2 cella kimaradt/)).toBeInTheDocument();
});

it("keeps used goals and drops a new row left empty", async () => {
  await open();
  expect(screen.getByRole("button", { name: "Törlés: Egy" })).toBeDisabled();
  expect(screen.getByRole("button", { name: "Törlés: Kettő" })).toBeEnabled();
  fireEvent.change(screen.getByLabelText("Terület"), { target: { value: "b" } });
  fireEvent.change(screen.getByLabelText("Szakasz"), {
    target: { value: "03-04" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Új sor" }));
  fireEvent.keyDown(screen.getByRole("textbox", { name: "Szakaszcél" }), {
    key: "Escape",
  });
  expect(screen.getByText(/^0 cél/)).toBeInTheDocument();
  save();
  expect(write).not.toHaveBeenCalled();
});

it("merges another editor's save goal by goal and asks about the same goal", async () => {
  await open();
  for (const [row, value] of [
    [0, "Az enyém"],
    [2, "Három javítva"],
  ] as const) {
    fireEvent.doubleClick(cell(row, 0));
    const field = screen.getByRole("textbox", { name: "Szakaszcél" });
    fireEvent.change(field, { target: { value } });
    fireEvent.keyDown(field, { key: "Enter" });
  }
  server.revision = 9;
  saved("a")[0].text = "Másé";
  saved("a")[1].text = "Kettő mástól";
  save();
  await screen.findByText(/Melyik maradjon/);
  expect(cell(1, 0)).toHaveTextContent("Kettő mástól");
  fireEvent.click(screen.getAllByRole("button", { name: "Ez maradjon" })[1]);
  expect(cell(0, 0)).toHaveTextContent("Másé");
  save();
  await waitFor(() => expect(saved("b")[0].text).toBe("Három javítva"));
  expect(saved("a").map((g: any) => g.text)).toEqual(["Másé", "Kettő mástól"]);
});

it("merges additions, deletions, moves and stage guides", () => {
  const base = area("a", "Első", ["Egy", "Kettő", "Három"]);
  const local: any = structuredClone(base);
  local.stageOutcomes[0].outcomes.splice(1, 1);
  local.stageOutcomes[0].outcomes.push({ id: "lo-8", text: "Helyi" });
  local.stageOutcomes[0].summary = "Irányelv";
  const remote: any = structuredClone(base);
  const [moved] = remote.stageOutcomes[0].outcomes.splice(0, 1);
  remote.stageOutcomes.push({ stage: "03-04", outcomes: [moved] });
  remote.stageOutcomes[0].outcomes.push({ id: "lo-9", text: "Távoli" });
  remote.name = "Átnevezve";
  const merged = mergeStrand(base, local, remote, order);
  expect(merged.goalConflicts).toEqual([]);
  expect(merged.conflicts).toEqual([]);
  expect(merged.result.name).toBe("Átnevezve");
  expect(merged.result.stageOutcomes[0].summary).toBe("Irányelv");
  expect(
    [...placedGoals(merged.result)].map(([id, { stage }]) => [id, stage]),
  ).toEqual([
    ["lo-3", "01-02"],
    ["lo-9", "01-02"],
    ["lo-8", "01-02"],
    ["lo-1", "03-04"],
  ]);
  // Deleted here, rewritten there: the editor has to decide.
  const rewritten: any = structuredClone(base);
  rewritten.stageOutcomes[0].outcomes[1].text = "Kettő újra";
  expect(mergeStrand(base, local, rewritten, order).goalConflicts).toEqual([
    "lo-2",
  ]);
});
