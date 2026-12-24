import { describe, expect, it } from "vitest";
import { moduleGoalTargets } from "./outcome-context";
import {
  newGoalId,
  replaceGoals,
  coverage,
  descendants,
  groupedTasks,
  moduleStats,
  scopedUnits,
  supportIndex,
  type Document,
} from "./workflow-model";
const document: Document = {
  curriculum: { strands: ["root"] },
  vocabularies: {
    stages: {
      "09-10": { name: "Önállósodás", yearGroups: [9, 10] },
      "07-08": { name: "Változás", yearGroups: [7, 8] },
    },
  },
  entities: [
    {
      type: "strand",
      id: "root",
      name: "Root",
      subStrands: ["middle"],
      outcomes: [{ id: "g-1", text: "Átfogó cél" }],
      stageOutcomes: [
        { stage: "09-10", outcomes: [{ id: "g-9", text: "Szakaszcél" }] },
      ],
    },
    { type: "strand", id: "middle", name: "Middle", subStrands: ["leaf"] },
    { type: "strand", id: "leaf", name: "Leaf" },
    {
      type: "programme",
      id: "year9",
      name: "Kilencedik",
      yearGroups: [9],
      units: ["unit"],
    },
    {
      type: "unit",
      id: "unit",
      name: "Test modul",
      strands: ["leaf"],
      learningOutcomes: [
        {
          id: "lo-1",
          text: "Modulcél",
          supports: ["strand/root#g-1", "strand/root#g-1"],
        },
        { id: "lo-2", text: "Még szabad" },
      ],
      lessons: ["lesson", { placeholder: true, sessionLabel: "2" }],
    },
    {
      type: "unit",
      id: "old",
      name: "Archív",
      status: "archived",
      yearGroup: 9,
      strands: ["leaf"],
      learningOutcomes: [{ id: "lo-1", supports: ["strand/root#g-9"] }],
    },
    { type: "lesson", id: "lesson", name: "Test foglalkozás" },
  ],
};

it("offers pillar and matching stage goals for a module's own branch", () => {
  const unit = document.entities.find((entity) => entity.id === "unit")!;
  const otherPillar = {
    type: "strand",
    id: "other",
    name: "Másik pillér",
    outcomes: [{ id: "g-1", text: "Másik cél." }],
  };
  const doc = { ...document, entities: [...document.entities, otherPillar] };
  expect(moduleGoalTargets(unit, doc)).toEqual(
    new Set(["strand/root#g-1", "strand/root#g-9"]),
  );
  expect(moduleGoalTargets({ ...unit, yearGroup: 7 }, doc)).toEqual(
    new Set(["strand/root#g-1"]),
  );
});
describe("curriculum editorial work projections", () => {
  it("keeps deep pillar membership and inherited programme years in the timeline", () => {
    expect([...descendants(document, "root")]).toEqual([
      "root",
      "middle",
      "leaf",
    ]);
    expect(scopedUnits(document, "root", "09-10").map((e) => e.id)).toEqual([
      "unit",
    ]);
    expect(scopedUnits(document, "root", "07-08")).toEqual([]);
  });
  it("counts placeholders and linked module outcomes separately", () => {
    expect(moduleStats(document.entities[4], document)).toEqual({
      slots: 2,
      missing: 1,
      linked: 1,
      goals: 2,
      years: [9],
    });
  });
  it("never treats year placement as goal coverage and excludes archived modules", () => {
    expect(coverage(document, document.entities[0], "09-10")).toEqual({
      total: 1,
      covered: 0,
    });
    expect(coverage(document, document.entities[0], "")).toEqual({
      total: 1,
      covered: 1,
    });
    expect(supportIndex(document).get("strand/root#g-1")?.size).toBe(1);
  });
  it("groups actual server tasks while inheriting a lesson's module scope", () => {
    const tasks = [
      { id: "1", code: "B", details: { entity: "unit/unit" } },
      { id: "2", code: "A2", details: { entity: "lesson/lesson" } },
      { id: "3", code: "A2", details: { entity: "lesson/other" } },
    ];
    const grouped = groupedTasks(tasks, document, "rule", "root", "09-10", "");
    expect(grouped.get("B")).toHaveLength(1);
    expect(grouped.get("A2")).toHaveLength(1);
  });
});

it("preserves existing goal-group order, absent summary and extension fields", () => {
  const entity = {
    type: "strand",
    id: "test",
    name: "Test",
    stageOutcomes: [
      { stage: "03-04", outcomes: [], "x-note": "keep" },
      { stage: "09-10", summary: "Existing", outcomes: [] },
    ],
  };
  const edited = replaceGoals(entity, "03-04", [{ id: "lo-1", text: "Test" }]);
  expect(edited.stageOutcomes.map((g: any) => g.stage)).toEqual([
    "03-04",
    "09-10",
  ]);
  expect(edited.stageOutcomes[0]["x-note"]).toBe("keep");
  expect("summary" in edited.stageOutcomes[0]).toBe(false);
  expect(entity.stageOutcomes[0].outcomes).toEqual([]);
});

it("creates stable reference fragments that satisfy the curriculum Outcome schema", () => {
  expect(newGoalId()).toMatch(/^[a-z]+(-[1-9][0-9]*)+$/);
});
