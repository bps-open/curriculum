import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PublicArticle } from "./PublicBrowser";
import { pillarModuleGroups } from "./module-sequence-model";
import { data, doc } from "./directory-fixture";

const pillar = {
  type: "strand",
  id: "feelings",
  name: "Az érzelmek számítanak",
  subStrands: ["child"],
};
const source = {
  ...doc,
  entities: [
    pillar,
    { type: "strand", id: "child", name: "Gyerekpillér" },
    {
      type: "unit",
      id: "late",
      name: "Későbbi",
      strands: ["feelings"],
      yearGroup: 10,
    },
    {
      type: "unit",
      id: "own",
      name: "Saját évfolyam",
      strands: ["feelings"],
      yearGroups: [2, 3],
    },
    {
      type: "unit",
      id: "inherited",
      name: "Örökölt évfolyam",
      strands: ["feelings"],
      learningOutcomes: [],
    },
    {
      type: "unit",
      id: "unassigned",
      name: "Évfolyam nélkül",
      strands: ["feelings"],
      status: "archived",
    },
    { type: "unit", id: "child-only", name: "Közvetett", strands: ["child"] },
    {
      type: "unit",
      id: "supports-only",
      name: "Csak célkapcsolat",
      learningOutcomes: [
        { id: "lo", text: "Cél", supports: ["strand/feelings#goal"] },
      ],
    },
    {
      type: "programme",
      id: "sequence",
      name: "Éves ív",
      yearGroups: [5],
      units: ["inherited", "own"],
      strands: ["feelings"],
    },
  ],
};
afterEach(cleanup);

it("uses descendant unit membership, ignores archival modules and sorts years numerically with own years before programme inheritance", () => {
  const groups = pillarModuleGroups(source, pillar.id);
  expect(groups.map((g) => g.year)).toEqual([2, 3, 5, 10, 0]);
  expect(
    groups.map((g) =>
      g.blocks.flatMap((b) => b.modules.map((m) => m.entity!.id)),
    ),
  ).toEqual([["own"], ["own"], ["inherited"], ["late"], ["child-only"]]);
  expect(pillarModuleGroups(source, "empty")).toEqual([]);
});

it("shows descendant modules despite directory text filters, links the TOC and removes module duplicates from backlinks", () => {
  const { container } = render(
    <PublicArticle
      entity={pillar}
      doc={source}
      code="TEST"
      search="?view=pillars&dq=érzelmek"
      backlinks={[
        { reference: "unit/own", name: "Saját évfolyam" },
        { reference: "unit/supports-only", name: "Csak célkapcsolat" },
        { reference: "lesson/other", name: "Másik tartalom" },
      ]}
    />,
  );
  const section = within(
    screen.getByRole("region", { name: "Évfolyamok és modulvázak" }),
  );
  expect(section.getByText(/4 modul a pillérhez/)).toBeVisible();
  expect(
    section.getAllByRole("heading", { level: 3 }).map((h) => h.textContent),
  ).toEqual([
    "2. évfolyam",
    "3. évfolyam",
    "5. évfolyam",
    "10. évfolyam",
    "Évfolyamhoz még nem rendelt",
  ]);
  expect(
    section.getByRole("link", { name: "Örökölt évfolyam" }),
  ).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/unit/inherited/?view=pillars&dq=%C3%A9rzelmek&pillar=feelings",
  );
  expect(section.queryByText(/Archív/)).not.toBeInTheDocument();
  expect(section.getByText("Közvetett")).toBeVisible();
  expect(section.queryByText("Csak célkapcsolat")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Évfolyamok és modulvázak" }),
  ).toHaveAttribute("href", "#related-modules");
  const backlinks = within(
    container.querySelector("#backlinks") as HTMLElement,
  );
  expect(backlinks.queryByText("Saját évfolyam")).not.toBeInTheDocument();
  expect(
    backlinks.getByRole("link", { name: "Csak célkapcsolat" }),
  ).toBeVisible();
  expect(backlinks.getByRole("link", { name: "Másik tartalom" })).toBeVisible();
});

it("keeps an explicit empty section and TOC on pillars without direct modules", () => {
  render(
    <PublicArticle
      entity={{ ...pillar, id: "empty" }}
      doc={source}
      code="TEST"
      search=""
    />,
  );
  expect(screen.getByText(/még nincs modulváz rögzítve/)).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Évfolyamok és modulvázak" }),
  ).toHaveAttribute("href", "#related-modules");
  expect(
    screen.queryByRole("heading", { name: "Innen hivatkoznak rá" }),
  ).not.toBeInTheDocument();
});

it("uses the same canonical pillar-year URL, preserves scope and shows only recorded annual goals before descendant modules", () => {
  const annual = {
    reference: "strand/child#annual",
    owner: "strand/child",
    name: "Éves cél",
    type: "outcome" as const,
    pillars: ["child"],
    years: [5],
  };
  const stage = {
    reference: "strand/feelings#stage",
    owner: "strand/feelings",
    name: "Szakaszcél",
    type: "outcome" as const,
    pillars: ["feelings"],
    years: [5, 6],
    stage: "s",
  };
  const other = {
    ...annual,
    reference: "strand/child#other",
    name: "Örökölt évfolyamú cél",
  };
  const scopedData = {
    ...data,
    nodes: [annual, stage, other],
    stages: { s: { name: "Szakasz", yearGroups: [5, 6] } },
    graph: {
      ...data.graph,
      placements: [
        { outcome: annual.reference, yearGroups: [5], depth: "introduce" },
      ],
    },
  };
  const input = {
    ...source,
    entities: [
      ...source.entities,
      {
        type: "unit",
        id: "child-five",
        name: "Gyerekpillér modulja",
        strands: ["child"],
        yearGroup: 5,
      },
    ],
  };
  const { rerender } = render(
    <PublicArticle
      entity={pillar}
      doc={input}
      code="TEST"
      search="?scope=internal"
      data={scopedData}
    />,
  );
  const years = screen.getByRole("navigation", { name: "Pillér évfolyamai" });
  expect(years.closest(".public-article-hero")).not.toBeNull();
  expect(
    within(years).getByRole("link", { name: "Minden évfolyam" }),
  ).toHaveAttribute("aria-current", "page");
  expect(
    within(years).getByRole("link", { name: "5. évfolyam" }),
  ).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/strand/feelings/?scope=internal&dy=5",
  );
  rerender(
    <PublicArticle
      entity={pillar}
      doc={input}
      code="TEST"
      search="?scope=internal&dy=5"
      data={scopedData}
    />,
  );
  expect(
    within(
      screen.getByRole("navigation", { name: "Pillér évfolyamai" }),
    ).getByRole("link", { name: "5. évfolyam" }),
  ).toHaveAttribute("aria-current", "page");
  expect(
    screen.getByRole("heading", {
      level: 1,
      name: "Az érzelmek számítanak – 5. évfolyam",
    }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: "Éves cél" })).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/strand/child/?scope=internal&dy=5#annual",
  );
  expect(screen.getByRole("link", { name: "Szakaszcél" })).toBeVisible();
  expect(screen.queryByText("Örökölt évfolyamú cél")).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Gyerekpillér modulja" }),
  ).toBeVisible();
  expect(screen.queryByText("Későbbi")).not.toBeInTheDocument();
});
