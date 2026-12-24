import { describe, expect, it } from "vitest";
import {
  directoryEntries,
  filterEntries,
  readFilters,
} from "./directory-model";
import { data, doc } from "./directory-fixture";
describe("directory filtering", () => {
  it("combines facets with AND, values with OR, and respects explicit placement over inherited years", () => {
    const entries = directoryEntries(data, doc);
    const f = readFilters("?dp=learning&ds=first,later&dk=skill");
    expect(filterEntries(entries.goals, data, f).map((e) => e.name)).toEqual([
      "Visszajelzésből tanul",
    ]);
    expect(entries.goals[0].stages).toEqual(["later"]);
    expect(
      filterEntries(entries.goals, data, { ...f, children: false }),
    ).toEqual([]);
    expect(
      filterEntries(entries.goals, data, { ...f, stages: ["first"] }),
    ).toEqual([]);
  });
  it("keeps unassigned goals and derives concept usage without creating prerequisite links", () => {
    const entries = directoryEntries(data, doc);
    expect(
      filterEntries(entries.goals, data, readFilters("?ds=unassigned")).map(
        (e) => e.name,
      ),
    ).toEqual(["Általános cél"]);
    expect(
      filterEntries(
        entries.concepts,
        data,
        readFilters("?dp=learning&ds=later"),
      ),
    ).toHaveLength(1);
    expect(data.graph.relations.map((r) => r.relation)).toEqual([
      "usesConcept",
    ]);
    expect(
      filterEntries(
        entries.goals,
        data,
        readFilters("?dc=concept/reflection&dq=visszajelzesbol"),
      ),
    ).toHaveLength(1);
  });
});
