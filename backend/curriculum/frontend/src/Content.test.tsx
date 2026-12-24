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

describe("draft until published", () => {
  it("offers preview only after an existing item's draft is saved", async () => {
    const live: api.RevisionState = {
      live: true,
      visibility: "public",
      latest_revision: 1,
      live_revision: 1,
      has_unpublished_changes: false,
    };
    const write = editor(entity, live);
    await screen.findByDisplayValue(entity.summary);
    const bar = within(screen.getByRole("region", { name: "Adatlap mentése" }));
    await bar.findByText("Közzétéve · Nyilvános");
    expect(bar.queryByRole("link", { name: "Előnézet" })).toBeNull();
    fireEvent.change(screen.getByDisplayValue(entity.summary), {
      target: { value: "Javítás" },
    });
    expect(bar.queryByRole("link", { name: "Előnézet" })).toBeNull();
    write.mockImplementation(async () => {
      vi.mocked(api.revisionStates).mockResolvedValue({
        revision: 3,
        data: {
          "unit/city": { ...live, latest_revision: 2, has_unpublished_changes: true },
        },
      });
      return { revision: 3, data: { code: "BPS-JOLLET" } };
    });
    fireEvent.click(bar.getByRole("button", { name: "Mentés" }));
    expect(await bar.findByRole("link", { name: "Előnézet" })).toHaveAttribute(
      "href",
      "/curriculum/browse/BPS-JOLLET/unit/city/?scope=preview",
    );
    vi.spyOn(window, "confirm").mockReturnValue(true);
    write.mockImplementation(async () => {
      vi.mocked(api.revisionStates).mockResolvedValue({ revision: 4, data: { "unit/city": live } });
      return { revision: 4, data: { code: "BPS-JOLLET" } };
    });
    fireEvent.click(bar.getByRole("button", { name: "Piszkozat elvetése" }));
    await waitFor(() => expect(bar.queryByRole("link", { name: "Előnézet" })).toBeNull());
  });

  it("saves as a draft and publishes only by the explicit action and audience", async () => {
    const write = editor().mockResolvedValue({
      revision: 3,
      data: { code: "BPS-JOLLET" },
    });
    const publish = vi.spyOn(api, "publishDrafts").mockResolvedValue({
      revision: 4,
      data: {
        references: ["unit/city"],
        dependencies: [],
        shared_lessons: [],
        errors: [],
      },
    });
    await screen.findByDisplayValue(entity.summary);
    const bar = within(screen.getByRole("region", { name: "Adatlap mentése" }));
    await bar.findByText("Piszkozat");
    fireEvent.change(screen.getByDisplayValue(entity.summary), {
      target: { value: "Javítás" },
    });
    fireEvent.click(bar.getByRole("button", { name: "Mentés és közzététel" }));
    const dialog = await screen.findByRole("dialog");
    expect(write).toHaveBeenCalledWith(
      "BPS-JOLLET/entities/unit/city/",
      "PUT",
      2,
      { entity: { ...entity, summary: "Javítás" } },
    );
    expect(publish).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
      expect.anything(),
      false,
    );
    fireEvent.change(within(dialog).getByLabelText("Közönség"), {
      target: { value: "public" },
    });
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Közzététel" }),
      ).toBeEnabled(),
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Közzététel" }));
    await waitFor(() =>
      expect(publish).toHaveBeenCalledWith(
        "BPS-JOLLET",
        3,
        ["unit/city"],
        "public",
        "",
        false,
      ),
    );
  });

  it("refreshes a clean module and its lesson list before checking atomic publication", async () => {
    const write = editor();
    const publish = vi
      .spyOn(api, "publishDrafts")
      .mockResolvedValue({
        revision: 4,
        data: {
          references: ["unit/city"],
          dependencies: [],
          shared_lessons: [],
          errors: [],
        },
      });
    await screen.findByDisplayValue(entity.summary);
    const bar = within(screen.getByRole("region", { name: "Adatlap mentése" }));
    await bar.findByText("Piszkozat");
    vi.mocked(api.read).mockResolvedValue({
      revision: 4,
      data: { entity: { ...entity, lessons: ["saved-lesson"] }, backlinks: [] },
    });
    fireEvent.click(bar.getByRole("button", { name: "Mentés és közzététel" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("checkbox", { name: "saved-lesson" }),
    );
    await waitFor(() =>
      expect(publish).toHaveBeenCalledWith(
        "BPS-JOLLET",
        4,
        ["unit/city", "lesson/saved-lesson"],
        "internal",
        "",
        true,
      ),
    );
    expect(write).not.toHaveBeenCalled();
  });
});

describe("visible entity save and undo", () => {
  it("removing a field stays local, can be undone and redone, and only persists on Save", async () => {
    const write = editor().mockResolvedValue({
      revision: 3,
      data: { code: "BPS-JOLLET" },
    });
    await screen.findByDisplayValue(entity.summary);
    const bar = within(screen.getByRole("region", { name: "Adatlap mentése" }));
    expect(bar.getByRole("button", { name: "Mentés" })).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Összefoglaló mező eltávolítása" }),
    );
    expect(bar.getByText("Nem mentett módosítások")).toBeVisible();
    expect(bar.getByText("Eltávolítva: Összefoglaló")).toBeVisible();
    expect(screen.queryByDisplayValue(entity.summary)).not.toBeInTheDocument();
    expect(write).not.toHaveBeenCalled();
    fireEvent.click(bar.getByRole("button", { name: "Visszavonás" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeInTheDocument();
    expect(bar.getByRole("button", { name: "Mentés" })).toBeDisabled();
    fireEvent.click(bar.getByRole("button", { name: "Újra" }));
    fireEvent.click(bar.getByRole("button", { name: "Mentés" }));
    await waitFor(() =>
      expect(bar.getByText("Minden módosítás elmentve")).toBeVisible(),
    );
    expect(write).toHaveBeenCalledWith(
      "BPS-JOLLET/entities/unit/city/",
      "PUT",
      2,
      { entity: { type: "unit", id: "city", name: entity.name } },
    );
    expect(bar.getByRole("button", { name: "Visszavonás" })).toBeEnabled();
    expect(bar.getByRole("button", { name: "Újra" })).toBeDisabled();
    fireEvent.click(bar.getByRole("button", { name: "Visszavonás" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeInTheDocument();
    expect(bar.getByText("Nem mentett módosítások")).toBeVisible();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("keeps failed edits available for undo and blocks editing while saving", async () => {
    const write = editor();
    let reject!: (error: Error) => void;
    write.mockImplementation(
      () =>
        new Promise((_resolve, no) => {
          reject = no;
        }),
    );
    await screen.findByDisplayValue(entity.summary);
    const bar = within(screen.getByRole("region", { name: "Adatlap mentése" }));
    fireEvent.change(screen.getByDisplayValue(entity.summary), {
      target: { value: "Új szöveg" },
    });
    fireEvent.click(bar.getByRole("button", { name: "Mentés" }));
    expect(bar.getByText("Mentés folyamatban…")).toBeVisible();
    expect(screen.getByDisplayValue("Új szöveg")).toBeDisabled();
    expect(bar.getByRole("button", { name: "Visszavonás" })).toBeDisabled();
    reject(new Error("Kapcsolati hiba"));
    await waitFor(() =>
      expect(bar.getByRole("alert")).toHaveTextContent("Kapcsolati hiba"),
    );
    expect(bar.getByText("Nem mentett módosítások")).toBeVisible();
    expect(screen.getByDisplayValue("Új szöveg")).toBeEnabled();
    fireEvent.click(bar.getByRole("button", { name: "Visszavonás" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeInTheDocument();
    expect(bar.getByRole("button", { name: "Mentés" })).toBeDisabled();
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
  const save = () =>
    fireEvent.click(screen.getByRole("button", { name: "Mentés" }));
  const type = (from: string, to: string) =>
    fireEvent.change(screen.getByDisplayValue(from), { target: { value: to } });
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
    await screen.findByDisplayValue(entity.summary);
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { name: "Kolléga címe" }));
    answer({ revision: 3, entity_revision: 3, editors: [] });
    await screen.findByText("Más mentése megjelent: Név.");
    expect(screen.getByDisplayValue("Saját")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Visszavonás" }));
    expect(screen.getByDisplayValue(entity.summary)).toBeVisible();
    expect(screen.getByDisplayValue("Kolléga címe")).toBeVisible();
    expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled();
    expect(write).not.toHaveBeenCalled();
  });

  it("merges different fields and retries when someone saved just before", async () => {
    others(2, 1);
    const write = editor()
      .mockRejectedValueOnce(conflict())
      .mockResolvedValue(result);
    await screen.findByDisplayValue(entity.summary);
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { name: "Kolléga címe" }));
    save();
    await screen.findByText("Minden módosítás elmentve");
    expect(write).toHaveBeenLastCalledWith(expect.any(String), "PUT", 3, {
      entity: { ...entity, name: "Kolléga címe", summary: "Saját" },
    });
  });

  it("never overwrites the same field without a choice", async () => {
    others(2, 1);
    const write = editor().mockRejectedValueOnce(conflict());
    await screen.findByDisplayValue(entity.summary);
    type(entity.summary, "Saját");
    vi.mocked(api.read).mockResolvedValue(saved(3, { summary: "Kollégáé" }));
    save();
    fireEvent.click(
      await screen.findByRole("button", { name: "Ezt veszem át" }),
    );
    expect(screen.getByDisplayValue("Kollégáé")).toBeVisible();
    expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled();
    expect(write).toHaveBeenCalledTimes(1);
  });
});
