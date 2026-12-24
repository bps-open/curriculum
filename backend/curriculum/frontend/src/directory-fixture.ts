import type { MapData } from "./model";
import type { Document } from "./workflow-model";
export const data: MapData = {
  pillars: [
    { id: "learning", name: "Tanulás", children: ["feedback"], level: "pillar" },
    { id: "feedback", name: "Visszajelzés", children: [], level: "developmentArea" },
  ],
  stages: {
    first: { name: "Első szakasz", yearGroups: [1, 2] },
    later: { name: "Későbbi szakasz", yearGroups: [9, 10] },
  },
  nodes: [
    {
      reference: "strand/feedback#one",
      name: "Visszajelzésből tanul",
      type: "outcome",
      owner: "strand/feedback",
      pillars: ["feedback", "learning"],
      years: [1],
      kind: "skill",
    },
    {
      reference: "strand/learning#two",
      name: "Megnevezi a célt",
      type: "outcome",
      owner: "strand/learning",
      pillars: ["learning"],
      years: [1],
      kind: "knowledge",
    },
    {
      reference: "strand/learning#three",
      name: "Általános cél",
      type: "outcome",
      owner: "strand/learning",
      pillars: ["learning"],
      years: [],
      kind: "habit",
    },
    {
      reference: "concept/reflection",
      name: "Reflexió",
      type: "concept",
      owner: "concept/reflection",
      pillars: [],
      years: [],
    },
  ],
  graph: {
    version: 1,
    relations: [
      {
        source: "strand/feedback#one",
        target: "concept/reflection",
        relation: "usesConcept",
      },
    ],
    placements: [
      {
        outcome: "strand/feedback#one",
        stage: "later",
        yearGroups: [],
        depth: "apply",
      },
    ],
  },
  conceptRelations: [],
  priorKnowledge: [],
};
export const doc: Document = {
  curriculum: { strands: ["learning"] },
  vocabularies: {
    stages: { first: { summary: "Alapok" }, later: { summary: "Önállóság" } },
  },
  entities: [
    {
      type: "strand",
      id: "learning",
      name: "Tanulás",
      subStrands: ["feedback"],
    },
    { type: "strand", id: "feedback", name: "Visszajelzés" },
    {
      type: "concept",
      id: "reflection",
      name: "Reflexió",
      body: "A tapasztalat átgondolása",
    },
  ],
};
