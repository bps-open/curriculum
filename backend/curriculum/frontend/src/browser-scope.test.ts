import { expect, it } from "vitest";
import { scopeDestination } from "./browser-scope";
import type { Document } from "./workflow-model";

const preview: Document = {
  curriculum: {},
  vocabularies: {},
  entities: [
    {
      type: "strand",
      id: "root",
      name: "Published pillar",
      subStrands: ["draft-area"],
    },
    { type: "strand", id: "draft-area", name: "New draft area" },
    {
      type: "unit",
      id: "new-unit",
      name: "New draft module",
      strands: ["draft-area"],
      lessons: ["lesson"],
    },
    {
      type: "unit",
      id: "shared-unit",
      name: "Published module",
      strands: ["root"],
      lessons: ["lesson"],
      learningOutcomes: [{ id: "lo-1", text: "New goal" }],
    },
    { type: "lesson", id: "lesson", name: "Draft lesson" },
  ],
};
const published: Document = {
  ...preview,
  entities: [
    preview.entities[0],
    { ...preview.entities[3], learningOutcomes: [] },
  ],
};

it("moves a new draft module to its nearest visible ancestor in the public scope", () => {
  expect(scopeDestination(preview, published, "unit/new-unit", "", [])).toEqual(
    { reference: "strand/root", fragment: "" },
  );
});
it("checks other authorized parents, and drops fragments no longer present on visible articles", () => {
  expect(
    scopeDestination(preview, published, "lesson/lesson", "", [
      "unit/new-unit",
    ]),
  ).toEqual({ reference: "unit/shared-unit", fragment: "" });
  expect(
    scopeDestination(preview, published, "unit/shared-unit", "lo-1", []),
  ).toEqual({ reference: "unit/shared-unit", fragment: "" });
  expect(
    scopeDestination(
      preview,
      { ...published, entities: [] },
      "unit/new-unit",
      "",
      [],
    ),
  ).toEqual({ reference: "", fragment: "" });
});
