import { InlineEditContext } from "./SchemaForm";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Content } from "./Content";
import * as api from "./api";

const entity = {
  type: "unit",
  id: "city",
  name: "Az Érzelmek Városa",
  summary: "Megőrzendő összefoglaló.",
};
function editor(
  value: Record<string, unknown> = entity,
  publication: api.RevisionState = {
    live: false,
    visibility: null,
    latest_revision: 1,
    live_revision: null,
    has_unpublished_changes: true,
    changed_by: [],
    saved_at: null,
  },
) {
  if (!vi.isMockFunction(api.reportPresence))
    vi.spyOn(api, "reportPresence").mockRejectedValue(new Error("offline"));
  vi.spyOn(api, "read").mockResolvedValue({
    revision: 2,
    data: { entity: value, backlinks: [] },
  });
  vi.spyOn(api, "revisionStates").mockResolvedValue({
    revision: 2,
    data: { "unit/city": publication },
  });
  vi.spyOn(api, "readPresence").mockResolvedValue({
    revision: 2,
    entity_revision: 1,
    editors: [],
  });
  vi.spyOn(api, "revisionHistory").mockResolvedValue({ revision: 2, data: [] });
  const write = vi.spyOn(api, "write");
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
          schema={{
            $defs: {
              Unit: {
                required: ["name"],
                properties: {
                  name: { type: "string" },
                  summary: { type: "string" },
                },
              },
            },
          }}
          choices={[]}
          stages={[]}
          revision={2}
          close={() => {}}
        />
      </QueryClientProvider>
    </InlineEditContext.Provider>,
  );
  return write;
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const live: api.RevisionState = {
  live: true,
  visibility: "public",
  latest_revision: 1,
  live_revision: 1,
  has_unpublished_changes: false,
  changed_by: [],
  saved_at: "2026-01-05T09:30:00Z",
};
const drafted = { ...live, latest_revision: 2, has_unpublished_changes: true };
const states = (data: Record<string, api.RevisionState>, revision = 3) =>
  vi.mocked(api.revisionStates).mockResolvedValue({ revision, data });
const plan = (
  references = ["unit/city"],
  audiences: api.PublishPlan["audiences"] = [],
) => ({
  revision: 4,
  data: { references, dependencies: [], shared_lessons: [], audiences, errors: [] },
});
const answer = { revision: 3, data: { code: "BPS-JOLLET" } };
/** ⌘S / Ctrl+S saves the draft at once instead of waiting for the timer. */
const save = () => fireEvent.keyDown(document, { key: "s", ctrlKey: true });
const type = (from: string, to: string) =>
  fireEvent.change(screen.getByDisplayValue(from), { target: { value: to } });
const findBar = async () => {
  await screen.findByDisplayValue(entity.summary);
  return within(screen.getByRole("region", { name: "Adatlap mentése" }));
};
async function menu(name: string) {
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "További közzétételi műveletek" }));
  await user.click(await screen.findByRole("menuitem", { name }));
}

describe("draft until published", () => {
  it("saves by itself, then names whose draft would be lost by discarding it", async () => {
    const write = editor(entity, live);
    const bar = await findBar();
    await screen.findByText("Közzétéve · Nyilvános");
    await bar.findByRole("button", { name: "Közzétéve" });
    // The last save is known before any typing.
    expect(screen.getByText("Mentve")).toBeVisible();
    expect(screen.getByText(/^· .*jan\. 5\., /)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Mentés" })).toBeNull();
    type(entity.summary, "Javítás");
    expect(screen.getByText("Mentés…")).toBeVisible();
    write.mockImplementation(async () => {
      states({ "unit/city": { ...drafted, changed_by: ["Test Kolléga"] } });
      return answer;
    });
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    await screen.findByText("Mentve");
    expect(screen.getByText("· most")).toBeVisible();
    await bar.findByText("Közzé nem tett módosítások");
    await menu("Piszkozat elvetése…");
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByText(/Módosította: Test Kolléga/)).toBeVisible();
    write.mockImplementation(async () => {
      states({ "unit/city": live }, 4);
      return { ...answer, revision: 4 };
    });
    fireEvent.click(dialog.getByRole("button", { name: "Piszkozat elvetése" }));
    await screen.findByDisplayValue(entity.summary);
    expect(write).toHaveBeenLastCalledWith("BPS-JOLLET/discard/", "POST", 3, {
      references: ["unit/city"],
    });
    await bar.findByRole("button", { name: "Közzétéve" });
  }, 15_000);

  it("asks again before discarding a draft that was saved meanwhile", async () => {
    const write = editor(entity, { ...drafted, changed_by: ["Test Anna"] });
    await findBar();
    // In the bar, and beside the title for narrow pages.
    expect(await screen.findAllByText("Közzé nem tett módosítások")).toHaveLength(2);
    await menu("Piszkozat elvetése…");
    const dialog = within(await screen.findByRole("dialog"));
    write.mockImplementation(async () => {
      states({
        "unit/city": {
          ...drafted,
          latest_revision: 9,
          changed_by: ["Test Anna", "Test Béla"],
        },
      });
      throw new api.ApiError(409, { revision: 3 });
    });
    fireEvent.click(dialog.getByRole("button", { name: "Piszkozat elvetése" }));
    await dialog.findByText(/Közben új mentés érkezett/);
    await dialog.findByText(/Test Anna, Test Béla/);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("does not offer to discard the draft of a withdrawn item", async () => {
    editor(entity, { ...drafted, live: false });
    await findBar();
    await screen.findByText("Piszkozat");
    await userEvent.click(
      screen.getByRole("button", { name: "További közzétételi műveletek" }),
    );
    await screen.findByRole("menuitem", { name: "Előnézet" });
    expect(
      screen.queryByRole("menuitem", { name: "Piszkozat elvetése…" }),
    ).toBeNull();
  });

  it("saves what is being typed before publishing with the chosen audience", async () => {
    const write = editor().mockResolvedValue(answer);
    const publish = vi.spyOn(api, "publishDrafts").mockResolvedValue(plan());
    const bar = await findBar();
    await screen.findByText("Piszkozat");
    type(entity.summary, "Javítás");
    fireEvent.click(bar.getByRole("button", { name: "Közzététel…" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(write).toHaveBeenCalledWith(
      "BPS-JOLLET/entities/unit/city/",
      "PUT",
      2,
      { entity: { ...entity, summary: "Javítás" } },
    );
    expect(publish.mock.calls.every((call) => call[6])).toBe(true);
    // A new item starts as internal.
    expect(dialog.getByLabelText("Közönség")).toHaveValue("internal");
    fireEvent.change(dialog.getByLabelText("Közönség"), {
      target: { value: "public" },
    });
    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Közzététel" })).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole("button", { name: "Közzététel" }));
    await waitFor(() =>
      expect(publish).toHaveBeenLastCalledWith(
        "BPS-JOLLET",
        2,
        ["unit/city"],
        "public",
        { "unit/city": "public" },
        "",
        false,
      ),
    );
  });

  it("publishes only the changed lesson of a module and keeps its audience", async () => {
    const write = editor({ ...entity, lessons: ["first", "second"] }, live);
    states({
      "unit/city": live,
      "lesson/first": live,
      "lesson/second": {
        ...drafted,
        visibility: "internal",
        changed_by: ["Test Anna"],
      },
    });
    vi.mocked(api.readPresence).mockResolvedValue({
      revision: 3,
      entity_revision: 1,
      editors: [{ name: "Test Béla", dirty: true }],
    });
    // Someone else's automatic save gives a new revision between two calls.
    const publish = vi
      .spyOn(api, "publishDrafts")
      .mockImplementation(async (_code, at) => {
        if (at !== 8) throw new api.ApiError(409, { revision: 8 });
        return plan(
          ["lesson/second"],
          [
            {
              reference: "lesson/second",
              visibility: "internal",
              previous: "internal",
            },
          ],
        );
      });
    const bar = await findBar();
    await screen.findByText("Mentve");
    fireEvent.click(bar.getByRole("button", { name: "Közzététel…" }));
    const dialog = within(await screen.findByRole("dialog"));
    expect(dialog.getByRole("checkbox", { name: "second" })).toBeChecked();
    expect(dialog.getByRole("checkbox", { name: "first" })).not.toBeChecked();
    expect(
      dialog.getByRole("checkbox", { name: entity.name }),
    ).not.toBeChecked();
    await dialog.findByText("Belső · Módosította: Test Anna");
    await dialog.findByText(/Test Béla most is szerkeszti/);
    expect(dialog.queryByLabelText("Közönség")).toBeNull();
    await waitFor(() =>
      expect(dialog.getByRole("button", { name: "Közzététel" })).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole("button", { name: "Közzététel" }));
    await waitFor(() =>
      expect(publish).toHaveBeenLastCalledWith(
        "BPS-JOLLET",
        8,
        ["lesson/second"],
        "public",
        {},
        "",
        false,
      ),
    );
    expect(write).not.toHaveBeenCalled();
  });
});

describe("visible entity save and undo", () => {
  it("names a removed field after the save too, and undo survives saving", async () => {
    const write = editor().mockResolvedValue(answer);
    const bar = await findBar();
    fireEvent.click(
      screen.getByRole("button", { name: "Összefoglaló mező eltávolítása" }),
    );
    expect(bar.getByText("Eltávolítva: Összefoglaló")).toBeVisible();
    expect(screen.queryByDisplayValue(entity.summary)).not.toBeInTheDocument();
    fireEvent.click(bar.getByRole("button", { name: "Vond vissza" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeInTheDocument();
    expect(bar.queryByText("Eltávolítva: Összefoglaló")).toBeNull();
    fireEvent.click(bar.getByRole("button", { name: "Állítsd vissza" }));
    expect(write).not.toHaveBeenCalled();
    save();
    await screen.findByText("Mentve");
    expect(write).toHaveBeenCalledWith(
      "BPS-JOLLET/entities/unit/city/",
      "PUT",
      2,
      { entity: { type: "unit", id: "city", name: entity.name } },
    );
    expect(bar.getByText("Eltávolítva: Összefoglaló")).toBeVisible();
    fireEvent.click(bar.getByRole("button", { name: "Vond vissza" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeInTheDocument();
    save();
    await waitFor(() =>
      expect(write).toHaveBeenLastCalledWith(expect.any(String), "PUT", 3, {
        entity,
      }),
    );
  });

  it("keeps focus and takes more typing while a save is on its way", async () => {
    let finish!: (value: typeof answer) => void;
    const write = editor().mockImplementationOnce(
      () => new Promise((resolve) => (finish = resolve)),
    );
    write.mockResolvedValue({ ...answer, revision: 4 });
    await findBar();
    screen.getByDisplayValue(entity.summary).focus();
    type(entity.summary, "Első");
    save();
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1));
    expect(screen.getByDisplayValue("Első")).toBeEnabled();
    type("Első", "Első és második");
    await act(async () => finish(answer));
    expect(screen.getByDisplayValue("Első és második")).toHaveFocus();
    save();
    await waitFor(() =>
      expect(write).toHaveBeenLastCalledWith(expect.any(String), "PUT", 3, {
        entity: { ...entity, summary: "Első és második" },
      }),
    );
    await screen.findByText("Mentve");
  });

  it("says why a save failed and keeps the edit", async () => {
    editor().mockRejectedValue(new Error("Kapcsolati hiba"));
    const bar = await findBar();
    type(entity.summary, "Új szöveg");
    save();
    expect(await bar.findByRole("alert")).toHaveTextContent("Kapcsolati hiba");
    expect(screen.getByDisplayValue("Új szöveg")).toBeEnabled();
    expect(bar.getByRole("button", { name: "Közzététel…" })).toBeDisabled();
    fireEvent.click(bar.getByRole("button", { name: "Vond vissza" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeInTheDocument();
  });
});

describe("two editors on the same item", () => {
  const saved = (revision: number, changes: object) => ({
    revision,
    data: { entity: { ...entity, ...changes }, backlinks: [] },
  });
  const conflict = () => new api.ApiError(409, { revision: 3 });
  const others = (revision: number, entity_revision: number, name?: string) =>
    vi.spyOn(api, "reportPresence").mockResolvedValue({
      revision,
      entity_revision,
      editors: name ? [{ name, dirty: true }] : [],
    });
  const result = { revision: 4, data: { code: "BPS-JOLLET" } };

  it("names the other editor and saves on the new revision when another item changed", async () => {
    others(3, 1, "Test Kolléga");
    const write = editor().mockResolvedValue(result);
    await screen.findByText("Test Kolléga most módosítja");
    type(entity.summary, "Saját");
    save();
    await waitFor(() =>
      expect(write).toHaveBeenCalledWith(expect.any(String), "PUT", 3, {
        entity: { ...entity, summary: "Saját" },
      }),
    );
  });

  it("shows a colleague's save, keeps the local text, and undo does not revert the colleague", async () => {
    let answer!: (value: api.Presence) => void;
    vi.spyOn(api, "reportPresence").mockReturnValue(
      new Promise((resolve) => (answer = resolve)),
    );
    const write = editor();
    await findBar();
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { name: "Kolléga címe" }));
    answer({ revision: 3, entity_revision: 3, editors: [] });
    await screen.findByText("Más mentése megjelent: Név.");
    expect(screen.getByDisplayValue("Saját")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Vond vissza" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeVisible();
    expect(screen.getByDisplayValue("Kolléga címe")).toBeVisible();
    save();
    await screen.findByText("Mentve");
    // The text is what the server already has.
    expect(write).not.toHaveBeenCalled();
  });

  it("merges different fields and retries when someone saved just before", async () => {
    others(2, 1);
    const write = editor()
      .mockRejectedValueOnce(conflict())
      .mockResolvedValue(result);
    await findBar();
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { name: "Kolléga címe" }));
    save();
    await screen.findByText("Mentve", {}, { timeout: 3000 });
    expect(write).toHaveBeenLastCalledWith(expect.any(String), "PUT", 3, {
      entity: { ...entity, name: "Kolléga címe", summary: "Saját" },
    });
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("never overwrites the same field without a choice", async () => {
    others(2, 1);
    const write = editor().mockRejectedValueOnce(conflict());
    const bar = await findBar();
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { summary: "Kollégáé" }));
    save();
    expect(await bar.findByRole("alert")).toHaveTextContent(
      "Ugyanazt más is módosította",
    );
    save();
    expect(write).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Ezt veszem át" }));
    expect(screen.getByDisplayValue("Kollégáé")).toBeVisible();
    await screen.findByText("Mentve");
    // The decision is over: a later edit of the same field is saved again.
    write.mockResolvedValue(result);
    type("Kollégáé", "Közös");
    save();
    await waitFor(() =>
      expect(write).toHaveBeenLastCalledWith(expect.any(String), "PUT", 3, {
        entity: { ...entity, summary: "Közös" },
      }),
    );
  });

  it("saves the own text once the editor chose it", async () => {
    others(2, 1);
    const write = editor()
      .mockRejectedValueOnce(conflict())
      .mockResolvedValue(result);
    await findBar();
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { summary: "Kollégáé" }));
    save();
    fireEvent.click(
      await screen.findByRole("button", { name: "Ezt tartom meg" }),
    );
    save();
    await waitFor(() =>
      expect(write).toHaveBeenLastCalledWith(expect.any(String), "PUT", 3, {
        entity: { ...entity, summary: "Saját" },
      }),
    );
  });
});

describe("history beside the form", () => {
  it("lists the latest four entries and restores from the full dialog", async () => {
    const write = editor().mockResolvedValue(answer);
    const record = (id: number, changes = {}): api.RevisionRecord => ({
      id,
      action: "draft",
      author: "Test Anna",
      created_at: "2026-12-29T10:00:00Z",
      message: "",
      content: entity,
      live: false,
      latest: id === 9,
      published_revision: null,
      saves: 1,
      ...changes,
    });
    vi.mocked(api.revisionHistory).mockResolvedValue({
      revision: 2,
      data: [record(9, { saves: 12 }), ...[8, 7, 6, 5].map((id) => record(id))],
    });
    await findBar();
    const panel = within(screen.getByRole("region", { name: "Előzmények" }));
    await panel.findByText("Piszkozat mentése · 12 mentés");
    expect(panel.getAllByRole("listitem")).toHaveLength(4);
    fireEvent.click(
      panel.getByRole("button", { name: "Összes változat és visszaállítás…" }),
    );
    const dialog = within(await screen.findByRole("dialog"));
    fireEvent.click((await dialog.findAllByRole("radio"))[4]);
    fireEvent.click(
      dialog.getByRole("button", { name: "Visszaállítás piszkozatként" }),
    );
    await waitFor(() =>
      expect(write).toHaveBeenCalledWith(
        "BPS-JOLLET/revisions/5/restore/",
        "POST",
        2,
        {},
      ),
    );
  });
});
