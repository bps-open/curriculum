import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { originOf } from "./provenance";
import {
  conceptUses,
  realThreadMembers,
  stageNodes,
} from "./learning-structure";
import { LearningArc } from "./LearningArc";
import { Provenance } from "./OriginLabels";
import type { Document } from "./workflow-model";
import type { MapData } from "./model";

const doc: Document = {
  curriculum: {},
  vocabularies: {},
  entities: [
    {
      type: "strand",
      id: "learning",
      name: "Tanulás",
      source: "Craft-export 2026",
      concepts: ["strategy"],
      threads: ["path"],
    },
    {
      type: "concept",
      id: "strategy",
      name: "Stratégia",
      body: "A fogalom magyarázata.",
    },
    { type: "thread", id: "path", name: "Tanulási szál" },
  ],
};
const data: MapData = {
  nodes: [
    {
      reference: "strand/learning#early",
      owner: "strand/learning",
      name: "Korábbi tudás",
      type: "outcome",
      stage: "07-08",
      years: [7, 8],
      pillars: ["learning"],
    },
    {
      reference: "strand/learning#later",
      owner: "strand/learning",
      name: "Későbbi tudás",
      type: "outcome",
      stage: "11-12",
      years: [11, 12],
      pillars: ["learning"],
    },
    {
      reference: "strand/learning#general",
      owner: "strand/learning",
      name: "Általános cél",
      type: "outcome",
      years: [],
      pillars: ["learning"],
    },
    {
      reference: "concept/strategy",
      owner: "concept/strategy",
      name: "Stratégia",
      type: "concept",
      years: [],
      pillars: ["learning"],
    },
  ],
  pillars: [{ id: "learning", name: "Tanulás", children: [] }],
  stages: {
    "07-08": { name: "Előző", yearGroups: [7, 8] },
    "09-10": { name: "Most", yearGroups: [9, 10] },
    "11-12": { name: "Következő", yearGroups: [11, 12] },
  },
  graph: {
    version: 1,
    placements: [],
    relations: [
      {
        source: "strand/learning#later",
        target: "strand/learning#early",
        relation: "requires",
      },
    ],
  },
  priorKnowledge: [],
  conceptRelations: [],
};

describe("source and authorship evidence", () => {
  it("never treats a Craft source as proof of human or verbatim authorship", () => {
    const evidence = originOf(doc.entities[0], "outcomes");
    expect(evidence.craft).toBe(true);
    expect(evidence.label).toBe("A tartalom eredete nincs rögzítve");
    expect(
      originOf({ ...doc.entities[0], provenance: { origin: "ai-generated" } })
        .label,
    ).toContain("AI-generált");
  });
  it("machine-generated fields override a human record marker without asserting AI authorship", () => {
    const entity = {
      ...doc.entities[0],
      provenance: { origin: "human", unreviewedFields: ["concepts"] },
    };
    expect(originOf(entity, "concepts").label).toContain("Gépi kitöltés");
    expect(originOf(entity, "body").machine).toBe(false);
    render(<Provenance entity={entity} field="concepts" />);
    expect(
      screen.getByText(/A rekordjelölés nem mezőnkénti/),
    ).toBeInTheDocument();
  });
});
describe("real learning structure", () => {
  it("does not turn an owner's concept list into direct outcome links or invent placements", () => {
    expect(
      conceptUses(data, doc, "concept/strategy").every((use) => !use.direct),
    ).toBe(true);
    expect(stageNodes(data.nodes, data, "09-10")).toEqual([]);
    expect(realThreadMembers(doc, "missing").size).toBe(0);
  });
  it("keeps previous and next stages navigable around an empty selected stage", () => {
    const select = vi.fn();
    render(
      <LearningArc
        data={data}
        doc={doc}
        pillar="learning"
        stage="09-10"
        year="9"
        view="learning-arc"
        editing
        select={select}
        go={vi.fn()}
        create={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Még nincs ide rendelt tanulási eredmény."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Korábbi tudás/ }));
    expect(select).toHaveBeenCalledWith(data.nodes[0]);
    expect(
      screen.getByRole("button", { name: /Későbbi tudás/ }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Átadás a MyBPS/ }),
    ).toBeDisabled();
  });
});
