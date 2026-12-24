import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import { CurriculumCatalog } from "./ModuleSequence";
import { Directory } from "./Directory";
import { directoryEntries } from "./directory-model";
import { moduleGroups } from "./module-sequence-model";
import { data, doc } from "./directory-fixture";
const source = {
  ...doc,
  curriculum: { name: "Teszt tantárgy" },
  entities: [
    ...doc.entities,
    {
      type: "unit",
      id: "second",
      name: "Második modul",
      yearGroup: 1,
      term: 2,
      strands: ["learning"],
      threads: ["growth"],
      lessons: ["one", "two"],
    },
    {
      type: "unit",
      id: "first",
      name: "Első modul",
      yearGroup: 1,
      term: 1,
      strands: ["feedback"],
    },
    { type: "unit", id: "shared", name: "Közös modul", programme: "sequence" },
    { type: "unit", id: "loose", name: "Besorolatlan modul" },
    {
      type: "programme",
      id: "sequence",
      name: "Éves ív",
      yearGroups: [1, 2],
      units: ["second", "first", "shared"],
    },
    { type: "thread", id: "growth", name: "Fejlődési szál" },
  ],
};
afterEach(cleanup);
it("keeps programme order, prioritises explicit module years and retains genuinely unassigned modules", () => {
  const entries = directoryEntries(data, source).modules;
  const groups = moduleGroups(source, entries, "", [1, 2]);
  expect(groups[0].blocks[0].modules.map((e) => e.entity!.id)).toEqual([
    "second",
    "first",
    "shared",
  ]);
  expect(groups[1].blocks[0].modules.map((e) => e.entity!.id)).toEqual([
    "shared",
  ]);
  expect(groups[2].blocks[0].modules.map((e) => e.entity!.id)).toEqual([
    "loose",
  ]);
  expect(entries.find((e) => e.entity!.id === "first")!.stages).toEqual([
    "first",
  ]);
});
it("lets a reader choose a subject, then a year and open a real module; threads highlight without hiding others", async () => {
  const user = userEvent.setup();
  const choose = vi.fn();
  const catalog = render(
    <CurriculumCatalog
      catalog={[
        {
          code: "TEST",
          name: "Teszt",
          subtitle: "Leírás",
          revision: 1,
          entity_count: 4,
        },
      ]}
      choose={choose}
    />,
  );
  await user.click(screen.getByRole("button", { name: "Teszt modulvázai" }));
  expect(choose).toHaveBeenCalledWith("TEST");
  catalog.unmount();
  const change = vi.fn();
  const open = vi.fn();
  render(
    <Directory
      data={data}
      doc={source}
      code="TEST"
      view="browse-overview"
      search="?dy=1&dthread=growth"
      editing={false}
      change={change}
      open={open}
      select={vi.fn()}
      create={vi.fn()}
    />,
  );
  const year = screen.getByRole("region", { name: "1. évfolyam modulvázai" });
  expect(
    within(year)
      .getAllByRole("heading", { level: 4 })
      .map((h) => h.textContent),
  ).toEqual(["Második modul", "Első modul", "Közös modul"]);
  expect(
    screen.queryByRole("region", { name: "2. évfolyam modulvázai" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("A kijelölt szál része")).toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: "Modul megnyitása: Második modul" }),
  );
  expect(open).toHaveBeenCalledWith("unit/second");
  await user.click(screen.getByRole("button", { name: "2. évfolyam" }));
  expect(change).toHaveBeenCalledWith(expect.objectContaining({ dy: "2" }));
});
