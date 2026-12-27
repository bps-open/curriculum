import type { Node, StrandLevel } from "./model";
import { yearsOf, type Document, type Entity } from "./workflow-model";

export function ownedOutcomes(entity: Entity) {
  return [
    ...(entity.outcomes ?? []),
    ...(entity.learningOutcomes ?? []),
    ...(entity.stageOutcomes ?? []).flatMap((s: any) => s.outcomes ?? []),
    ...(entity.competencyAreas ?? []).flatMap((s: any) => s.outcomes ?? []),
  ] as {
    id: string;
    text: string;
    chapter?: string;
    kind?: string;
    supports?: string[];
    "x-bps-goal"?: Record<string, unknown>;
  }[];
}

/** Targets a module can contribute to through its curriculum and assigned strands. */
export function moduleGoalTargets(unit: Entity, doc: Document) {
  const strands = new Map(
    doc.entities
      .filter((entity) => entity.type === "strand")
      .map((strand) => [strand.id, strand]),
  );
  const parents = new Map<string, string>(
    [...strands.values()].flatMap((strand) =>
      (strand.subStrands ?? []).map((id: string) => [id, strand.id] as const),
    ),
  );
  const assigned: string[] = unit.strands ?? [];
  const relevant = new Set<string>();
  function includeChildren(id: string) {
    if (relevant.has(id)) return;
    relevant.add(id);
    for (const child of strands.get(id)?.subStrands ?? [])
      includeChildren(child);
  }
  for (const id of assigned) includeChildren(id);
  for (const id of assigned) {
    let parent = parents.get(id);
    while (parent && !relevant.has(parent)) {
      relevant.add(parent);
      parent = parents.get(parent);
    }
  }
  const targets = new Set<string>();
  const years =
    unit.yearGroup === undefined ? yearsOf(unit, doc) : [unit.yearGroup];
  for (const owner of [doc.curriculum, ...strands.values()]) {
    if (owner.type === "strand" && assigned.length && !relevant.has(owner.id))
      continue;
    const reference =
      owner.type === "strand" ? "strand/" + owner.id : "curriculum";
    for (const outcome of owner.outcomes ?? [])
      targets.add(reference + "#" + outcome.id);
    for (const group of owner.stageOutcomes ?? []) {
      const stageYears: number[] | undefined =
        doc.vocabularies.stages?.[group.stage]?.yearGroups;
      if (
        years.length &&
        stageYears &&
        !years.some((year) => stageYears.includes(year))
      )
        continue;
      for (const outcome of group.outcomes)
        targets.add(reference + "#" + outcome.id);
    }
  }
  return targets;
}
/** Ownership and explicit support links are distinct from pillar membership. */
export function outcomeContext(node: Node, doc: Document, level?: StrandLevel) {
  const owner =
    node.owner === "curriculum"
      ? doc.curriculum
      : doc.entities.find((e) => `${e.type}/${e.id}` === node.owner);
  const id = node.reference.split("#")[1];
  const outcome = owner && ownedOutcomes(owner).find((o) => o.id === id);
  const stage =
    owner?.stageOutcomes?.find((s: any) =>
      s.outcomes?.some((o: any) => o.id === id),
    )?.stage ?? node.stage;
  const strandGoal =
    level === "topic"
      ? "Témacél"
      : level === "developmentArea"
        ? "Fejlesztési területi cél"
        : "Pillércél";
  const scope =
    (
      {
        strand: stage ? `Szakaszvégi ${strandGoal.toLowerCase()}` : strandGoal,
        unit: "Modulcél",
        lesson: "Foglalkozáscél",
        programme: "Éves cél",
        activity: "Gyakorlat célja",
      } as Record<string, string>
    )[owner?.type ?? ""] ?? (stage ? "Tantárgyi szakaszcél" : "Kurikulumcél");
  const modules = doc.entities
    .filter((e) => e.type === "unit")
    .flatMap((e) =>
      ownedOutcomes(e)
        .filter((o) => o.supports?.includes(node.reference))
        .map((o) => ({
          owner: e,
          outcome: o,
          reference: `unit/${e.id}#${o.id}`,
        })),
    );
  return {
    owner,
    scope,
    stage,
    chapter: outcome?.chapter,
    goal: outcome?.["x-bps-goal"],
    supports: [
      ...new Set([...(node.supports ?? []), ...(outcome?.supports ?? [])]),
    ],
    modules,
  };
}

/** Everything a `[[type/id#outcome]]` link can point at, by reference. */
export function linkTargets(doc: Document) {
  const targets = new Map<
    string,
    { type: string; title: string; subtitle?: string; summary?: string }
  >();
  const owners = [
    { ...doc.curriculum, reference: "curriculum", type: "curriculum" },
    ...doc.entities.map((e) => ({ ...e, reference: `${e.type}/${e.id}` })),
  ];
  for (const owner of owners) {
    targets.set(owner.reference, {
      type: owner.type,
      title: owner.name,
      summary: owner.summary,
    });
    for (const outcome of ownedOutcomes(owner))
      targets.set(`${owner.reference}#${outcome.id}`, {
        type: "outcome",
        title: outcome.text,
        subtitle: owner.name,
      });
  }
  return targets;
}
