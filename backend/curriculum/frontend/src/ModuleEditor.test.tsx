import { InlineEditContext } from "./SchemaForm";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Content } from "./Content";
import * as api from "./api";

const text = { type: "string" };
const schema = {
  $defs: {
    Unit: {
      required: ["name"],
      properties: {
        name: text,
        summary: text,
        status: text,
        visibility: text,
        lessons: { type: "array", items: text },
      },
    },
    Lesson: {
      required: ["name"],
      properties: {
        name: text,
        brief: text,
        focus: text,
        learningSituation: text,
        sessionLabel: text,
        status: text,
        visibility: text,
      },
    },
  },
};

function setup() {
  let revision = 7;
  const data: Record<string, any> = {
    "unit/city": {
      type: "unit",
      id: "city",
      name: "Az Érzelmek Városa",
      visibility: "internal",
      summary: "Meglévő EQ-modulváz.",
      status: "draft",
      lessons: [
        "feelings",
        {
          placeholder: true,
          sessionLabel: "EXTRA",
          note: "Csoporthoz igazítandó",
          "x-slot": "keep",
        },
        "connections",
      ],
      sections: [
        {
          title: "Közös munka",
          lessons: ["feelings", "connections"],
          "x-section": true,
        },
      ],
      "x-import": { keep: true },
    },
    "lesson/feelings": {
      type: "lesson",
      id: "feelings",
      name: "Érzelmeink",
      brief: "Meglévő foglalkozásváz.",
      learningSituation: "Érzelemkártyás beszélgetés.",
      focus: "Érzelmi szókincs",
      sessionLabel: "1",
      "x-source": "Megőrzendő",
      resources: [{ title: "Tanári háttér" }],
    },
    "lesson/connections": {
      type: "lesson",
      id: "connections",
      name: "Kapcsolódás",
      brief: "Közös játék.",
    },
    "lesson/extra": {
      type: "lesson",
      id: "extra",
      name: "További foglalkozás",
    },
  };
  const read = vi.spyOn(api, "read").mockImplementation(async (path) => {
    if (path.includes("/export/json/"))
      return {
        curriculum: { name: "Jóllét" },
        entities: Object.values(data),
      } as any;
    const [, , kind, id] = path.split("/");
    return {
      revision,
      data: { entity: structuredClone(data[`${kind}/${id}`]), backlinks: [] },
    } as any;
  });
  const write = vi
    .spyOn(api, "write")
    .mockImplementation(async (path, method, base, body: any) => {
      if (base !== revision) throw new api.ApiError(409, {});
      data[`${body.entity.type}/${body.entity.id}`] = structuredClone(
        body.entity,
      );
      revision += 1;
      return { revision, data: { code: "BPS-JOLLET" } };
    });
  const choices = Object.values(data).map((e) => ({
    id: e.id,
    type: e.type,
    name: e.name,
    reference: `${e.type}/${e.id}`,
  }));
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <InlineEditContext.Provider value={false}>
      <QueryClientProvider client={client}>
        <Content
          code="BPS-JOLLET"
          kind="unit"
          slug="city"
          editing
          schema={schema}
          choices={choices}
          stages={[]}
          revision={7}
          close={() => {}}
        />
      </QueryClientProvider>
    </InlineEditContext.Provider>,
  );
  return {
    write,
    read,
    data,
    advanceRevision: () => {
      revision += 1;
    },
  };
}
const list = () =>
  within(screen.getByRole("region", { name: "Rendezhető foglalkozáslista" }));
const moduleSave = () =>
  within(screen.getByRole("region", { name: "Adatlap mentése" })).getByRole(
    "button",
    { name: "Mentés" },
  );
const detail = () =>
  within(screen.getByRole("region", { name: "Foglalkozásrészletező" }));

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("existing EQ module workbench", () => {
  it("keeps a conflicting lesson draft until the editor explicitly chooses a field value", async () => {
    const { data, advanceRevision } = setup();
    await screen.findByDisplayValue("Meglévő EQ-modulváz.");
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: "Foglalkozások (3)" }),
      {
        button: 0,
      },
    );
    fireEvent.click(list().getByRole("button", { name: "Érzelmeink" }));
    fireEvent.change(await screen.findByDisplayValue("Érzelmi szókincs"), {
      target: { value: "Saját pontosítás." },
    });
    data["lesson/feelings"].focus = "Kolléga pontosítása.";
    advanceRevision();
    fireEvent.click(detail().getByRole("button", { name: "Mentés" }));
    const keep = await detail().findByRole("button", {
      name: "Ezt tartom meg",
    });
    expect(screen.getByDisplayValue("Saját pontosítás.")).toBeVisible();
    expect(detail().getByRole("button", { name: "Mentés" })).toBeDisabled();
    fireEvent.click(keep);
    fireEvent.click(detail().getByRole("button", { name: "Mentés" }));
    await waitFor(() =>
      expect(data["lesson/feelings"].focus).toBe("Saját pontosítás."),
    );
  });

  it("retries a failed attachment without creating the lesson twice", async () => {
    const { write, read } = setup();
    await screen.findByDisplayValue("Meglévő EQ-modulváz.");
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: "Foglalkozások (3)" }),
      {
        button: 0,
      },
    );
    fireEvent.click(
      list().getByRole("button", { name: "Foglalkozás hozzárendelése" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Új foglalkozás létrehozása" }),
    );
    fireEvent.change(detail().getByRole("textbox", { name: "Név" }), {
      target: { value: "Új történet" },
    });
    const readNormally = read.getMockImplementation()!;
    let readsAfterCreate = 0;
    read.mockImplementation(async (...args) => {
      if (
        write.mock.calls.length &&
        args[0].includes("entities/unit/") &&
        ++readsAfterCreate === 2
      )
        throw new Error("Megszakadt a frissítés");
      return readNormally(...args);
    });
    fireEvent.click(
      detail().getByRole("button", { name: "Létrehozás és listához adás" }),
    );
    fireEvent.click(
      await detail().findByRole("button", {
        name: "Hozzárendelés újrapróbálása",
      }),
    );
    await screen.findByText(
      "A foglalkozás létrejött. A hozzárendelést a modul Mentés gombja rögzíti.",
    );
    expect(
      write.mock.calls.filter(([, method]) => method === "POST"),
    ).toHaveLength(1);
    await waitFor(() => expect(moduleSave()).toBeEnabled());
    fireEvent.click(moduleSave());
    await waitFor(() => expect(moduleSave()).toBeDisabled());
  });

  it("reorders real lessons and placeholders locally, preserves source fields, supports undo and saves explicitly", async () => {
    const { write, data } = setup();
    await screen.findByDisplayValue("Meglévő EQ-modulváz.");
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: "Foglalkozások (3)" }),
      {
        button: 0,
      },
    );
    fireEvent.click(
      list().getByRole("button", {
        name: "Üres foglalkozáshely fel · 2. hely",
      }),
    );
    expect(list().getAllByRole("listitem")[0]).toHaveTextContent("EXTRA");
    expect(write).not.toHaveBeenCalled();
    fireEvent.click(
      within(screen.getByRole("region", { name: "Adatlap mentése" })).getByRole(
        "button",
        { name: "Visszavonás" },
      ),
    );
    expect(list().getAllByRole("listitem")[0]).toHaveTextContent("Érzelmeink");
    fireEvent.click(
      list().getByRole("button", {
        name: "Üres foglalkozáshely fel · 2. hely",
      }),
    );
    await waitFor(() => expect(moduleSave()).toBeEnabled());
    fireEvent.click(moduleSave());
    await waitFor(() => expect(moduleSave()).toBeDisabled());
    expect(data["unit/city"].lessons[0]).toEqual({
      placeholder: true,
      sessionLabel: "EXTRA",
      note: "Csoporthoz igazítandó",
      "x-slot": "keep",
    });
    expect(data["unit/city"]["x-import"]).toEqual({ keep: true });
    expect(data["unit/city"].sections[0].lessons).toEqual([
      "feelings",
      "connections",
    ]);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("requires a saved module before editing a lesson, protects unsaved lesson changes and refreshes the module revision after save", async () => {
    const { write, read, data } = setup();
    fireEvent.change(await screen.findByDisplayValue("Meglévő EQ-modulváz."), {
      target: { value: "Módosított modul." },
    });
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: "Foglalkozások (3)" }),
      {
        button: 0,
      },
    );
    fireEvent.click(list().getByRole("button", { name: "Érzelmeink" }));
    expect(
      screen.getByText(
        "A foglalkozás megnyitása előtt mentsd a modul módosításait.",
      ),
    ).toBeVisible();
    expect(
      read.mock.calls.some(([path]) => path.includes("entities/lesson/")),
    ).toBe(false);
    await waitFor(() => expect(moduleSave()).toBeEnabled());
    fireEvent.click(moduleSave());
    await waitFor(() => expect(moduleSave()).toBeDisabled());
    fireEvent.click(list().getByRole("button", { name: "Érzelmeink" }));
    fireEvent.change(await screen.findByDisplayValue("Érzelmi szókincs"), {
      target: { value: "Pontosított fókusz." },
    });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    fireEvent.click(list().getByRole("button", { name: "Kapcsolódás" }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByDisplayValue("Pontosított fókusz.")).toBeVisible();
    fireEvent.click(detail().getByRole("button", { name: "Mentés" }));
    await waitFor(() =>
      expect(data["lesson/feelings"].focus).toBe("Pontosított fókusz."),
    );
    await waitFor(() =>
      expect(detail().getByRole("button", { name: "Mentés" })).toBeDisabled(),
    );
    await waitFor(() =>
      expect(
        detail().getByRole("button", { name: "Részletező bezárása" }),
      ).toBeEnabled(),
    );
    fireEvent.click(
      detail().getByRole("button", { name: "Részletező bezárása" }),
    );
    await waitFor(() =>
      expect(
        screen.queryByDisplayValue("Pontosított fókusz."),
      ).not.toBeInTheDocument(),
    );
    fireEvent.mouseDown(screen.getByRole("tab", { name: "Moduladatlap" }), {
      button: 0,
    });
    fireEvent.change(screen.getByDisplayValue("Módosított modul."), {
      target: { value: "Második modulmódosítás." },
    });
    fireEvent.click(moduleSave());
    await waitFor(() => expect(write).toHaveBeenCalledTimes(3));
    expect(write.mock.calls.map(([, , revision]) => revision)).toEqual([
      7, 8, 9,
    ]);
    expect(data["lesson/feelings"]["x-source"]).toBe("Megőrzendő");
    expect(data["lesson/feelings"].resources).toEqual([
      { title: "Tanári háttér" },
    ]);
  });

  it("fills a placeholder with an existing lesson and removes section membership when removing a lesson from the module", async () => {
    const { data } = setup();
    await screen.findByDisplayValue("Meglévő EQ-modulváz.");
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: "Foglalkozások (3)" }),
      {
        button: 0,
      },
    );
    fireEvent.click(
      list().getByRole("button", { name: "Foglalkozás hozzárendelése" }),
    );
    fireEvent.focus(
      screen.getByRole("combobox", { name: "Meglévő foglalkozás" }),
    );
    fireEvent.click(
      await screen.findByRole("option", { name: "További foglalkozás" }),
    );
    fireEvent.click(
      list().getByRole("button", { name: "Érzelmeink levétele · 1. hely" }),
    );
    fireEvent.click(moduleSave());
    await waitFor(() =>
      expect(data["unit/city"].lessons).toEqual(["extra", "connections"]),
    );
    expect(data["unit/city"].sections).toEqual([
      { title: "Közös munka", lessons: ["connections"], "x-section": true },
    ]);
    expect(data["lesson/feelings"].brief).toBe("Meglévő foglalkozásváz.");
  });

  it("creates an internal draft for a missing lesson and attaches it only on explicit module save", async () => {
    const { data, write } = setup();
    await screen.findByDisplayValue("Meglévő EQ-modulváz.");
    fireEvent.mouseDown(
      screen.getByRole("tab", { name: "Foglalkozások (3)" }),
      {
        button: 0,
      },
    );
    fireEvent.click(
      list().getByRole("button", { name: "Foglalkozás hozzárendelése" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Új foglalkozás létrehozása" }),
    );
    fireEvent.change(detail().getByRole("textbox", { name: "Név" }), {
      target: { value: "Érzelmi napló" },
    });
    fireEvent.click(
      detail().getByRole("button", { name: "Létrehozás és listához adás" }),
    );
    await screen.findByText(
      "A foglalkozás létrejött. A hozzárendelést a modul Mentés gombja rögzíti.",
    );
    expect(data["lesson/erzelmi-naplo"].visibility).toBe("internal");
    expect(data["unit/city"].lessons[1]).toHaveProperty("placeholder", true);
    fireEvent.click(moduleSave());
    await waitFor(() =>
      expect(data["unit/city"].lessons[1]).toBe("erzelmi-naplo"),
    );
    expect(
      write.mock.calls.map(([, method, revision]) => [method, revision]),
    ).toEqual([
      ["POST", 7],
      ["PUT", 8],
    ]);
  });
});
