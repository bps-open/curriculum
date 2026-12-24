import { describe, expect, it } from "vitest";
import {
  filteredNodes,
  entityView,
  contentHref,
  mergeFields,
  slugify,
  wikiLinks,
  type MapData,
} from "./model";

describe("curriculum learning structure", () => {
  it("preserves Hungarian letters in text and makes stable URL slugs", () => {
    expect(slugify("Tanulni tanulunk: önálló tanulás")).toBe(
      "tanulni-tanulunk-onallo-tanulas",
    );
  });
  it("keeps goal fragments and labels in hypertext", () => {
    expect(
      wikiLinks("[[strand/tanulas#lo-1|Cél]]", "/curriculum/browse/TEST/"),
    ).toBe("[Cél](/curriculum/browse/TEST/strand/tanulas/#lo-1)");
    expect(wikiLinks("`[[concept/abc]]`", "/x/")).toBe("`[[concept/abc]]`");
  });
  it("shows the current title of a link without its own label", () => {
    const title = (ref: string) =>
      ({ "tool/kor": "Kör [új]", "strand/a#lo-1": "Cél" })[ref];
    expect(
      wikiLinks(
        "[[tool/kor]] [[strand/a#lo-1]] [[tool/kor|saját]] [[tool/nincs]]",
        "/x/",
        title,
      ),
    ).toBe(
      "[Kör \\[új\\]](/x/tool/kor/) [Cél](/x/strand/a/#lo-1) [saját](/x/tool/kor/) [tool/nincs](/x/tool/nincs/)",
    );
  });
  it("does not overwrite an unrelated concurrent change", () => {
    const base = { name: "A", body: "Old" },
      local = { ...base, name: "B" },
      remote = { ...base, body: "New" };
    expect(mergeFields(base, local, remote)).toEqual({
      result: { name: "B", body: "New" },
      conflicts: [],
    });
  });
  it("requires an explicit choice for a concurrent change to the same field", () => {
    expect(
      mergeFields({ body: "A" }, { body: "B" }, { body: "C" }).conflicts,
    ).toEqual(["body"]);
  });
  it("includes deep pillar descendants and explicit year placements", () => {
    const data = {
      pillars: [
        { id: "a", name: "A", children: ["b"] },
        { id: "b", name: "B", children: ["c"] },
        { id: "c", name: "C", children: [] },
      ],
      nodes: [
        {
          reference: "strand/c#lo-1",
          name: "Goal",
          type: "outcome",
          pillars: ["c"],
          years: [],
          owner: "strand/c",
        },
      ],
      graph: {
        version: 1,
        relations: [],
        placements: [
          { outcome: "strand/c#lo-1", yearGroups: [9], depth: "deepen" },
        ],
      },
      stages: {},
      conceptRelations: [],
      priorKnowledge: [],
    } as MapData;
    expect(filteredNodes(data, "a", "9")).toHaveLength(1);
    expect(filteredNodes(data, "a", "8")).toHaveLength(0);
  });
});

it("filters source stage outcomes and explicit stage-only placements without inventing assignments", () => {
  const data = {
    nodes: [
      {
        reference: "strand/a#general",
        name: "General",
        type: "outcome",
        owner: "strand/a",
        pillars: ["a"],
        years: [],
      },
      {
        reference: "strand/a#source",
        name: "Source",
        type: "outcome",
        owner: "strand/a",
        pillars: ["a"],
        years: [],
        stage: "03-04",
      },
      {
        reference: "strand/a#placed",
        name: "Placed",
        type: "outcome",
        owner: "strand/a",
        pillars: ["a"],
        years: [],
      },
    ],
    pillars: [{ id: "a", name: "A", children: [] }],
    stages: {
      "03-04": { name: "Felfedezés", yearGroups: [3, 4] },
      "09-10": { name: "Önállósodás", yearGroups: [9, 10] },
    },
    graph: {
      version: 1,
      relations: [],
      placements: [
        {
          outcome: "strand/a#placed",
          stage: "09-10",
          yearGroups: [],
          depth: "deepen",
        },
      ],
    },
    conceptRelations: [],
    priorKnowledge: [],
  } as MapData;
  expect(filteredNodes(data, "a", "", "03-04").map((n) => n.name)).toEqual([
    "Source",
  ]);
  expect(filteredNodes(data, "a", "", "09-10").map((n) => n.name)).toEqual([
    "Placed",
  ]);
  expect(filteredNodes(data, "a", "9", "09-10").map((n) => n.name)).toEqual([
    "Placed",
  ]);
  expect(filteredNodes(data, "a", "", "unassigned").map((n) => n.name)).toEqual(
    ["General"],
  );
});

it("keeps module navigation and list filters across opening, reloading and returning", () => {
  expect(entityView("unit")).toBe("implementations");
  expect(entityView("lesson")).toBe("implementations");
  expect(entityView("concept")).toBe("concepts");
  expect(entityView("tool")).toBe("tools");
  const href = contentHref(
    "/curriculum/editor/CUR/",
    "unit/test",
    "?view=implementations&pillar=tanulas&stage=09-10&year=9",
    { type: "unit", scope: "CUR", page: 2 },
  );
  const url = new URL(href, "http://curriculum.test");
  expect(url.pathname).toBe("/curriculum/editor/CUR/unit/test/");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    view: "implementations",
    pillar: "tanulas",
    stage: "09-10",
    year: "9",
    type: "unit",
    scope: "CUR",
    page: "2",
  });
  expect(contentHref("/curriculum/browse/CUR/", "unit/test", "")).toContain(
    "view=implementations",
  );
  expect(
    contentHref(
      "/curriculum/browse/CUR/",
      "concept/test",
      "?view=search&q=tanulás",
    ),
  ).toContain("view=search");
});
