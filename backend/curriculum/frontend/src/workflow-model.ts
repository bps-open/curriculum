/** Curriculum navigation projections. A teaching sequence is not a prerequisite graph. */
export type Entity = {
  type: string;
  id: string;
  name: string;
  [key: string]: any;
};
export type Document = {
  curriculum: any;
  vocabularies: { stages?: Record<string, any> };
  entities: Entity[];
};
export const workflowViews = [
  "overview",
  "goals",
  "stages",
  "mapping",
  "programmes",
  "timeline",
];
export function descendants(doc: Document, pillar: string): Set<string> {
  const result = new Set(pillar ? [pillar] : []);
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of doc.entities.filter(
      (e) => e.type === "strand" && result.has(e.id),
    ))
      for (const id of e.subStrands ?? [])
        if (!result.has(id)) {
          result.add(id);
          changed = true;
        }
  }
  return result;
}
export function yearsOf(entity: Entity, doc: Document): number[] {
  const years = new Set<number>(
    entity.yearGroups ??
      (entity.yearGroup !== undefined ? [entity.yearGroup] : []),
  );
  for (const p of doc.entities.filter(
    (e) =>
      e.type === "programme" &&
      ((e.units ?? []).includes(entity.id) || e.id === entity.programme),
  ))
    for (const year of p.yearGroups ?? []) years.add(year);
  return [...years].sort((a, b) => a - b);
}
export function scopedUnits(doc: Document, pillar = "", stage = "", year = "") {
  const strands = descendants(doc, pillar);
  return doc.entities.filter(
    (e) =>
      e.type === "unit" &&
      e.status !== "archived" &&
      (!pillar || (e.strands ?? []).some((p: string) => strands.has(p))) &&
      (!year || yearsOf(e, doc).includes(Number(year))) &&
      (!stage ||
        (stage === "unassigned"
          ? !yearsOf(e, doc).length
          : yearsOf(e, doc).some((y) =>
              doc.vocabularies.stages?.[stage]?.yearGroups.includes(y),
            ))),
  );
}
export function goalsOf(entity: Entity) {
  return [
    ...(entity.outcomes ?? []).map((o: any) => ({
      ...o,
      stage: "",
      reference: `${entity.type}/${entity.id}#${o.id}`,
    })),
    ...(entity.stageOutcomes ?? []).flatMap((g: any) =>
      (g.outcomes ?? []).map((o: any) => ({
        ...o,
        stage: g.stage,
        reference: `${entity.type}/${entity.id}#${o.id}`,
      })),
    ),
  ];
}
export function supportIndex(doc: Document) {
  const result = new Map<string, Set<string>>();
  for (const e of doc.entities.filter(
    (e) => e.type === "unit" && e.status !== "archived",
  ))
    for (const o of e.learningOutcomes ?? [])
      for (const ref of o.supports ?? []) {
        if (!result.has(ref)) result.set(ref, new Set());
        result.get(ref)!.add(e.id);
      }
  return result;
}
export function moduleStats(unit: Entity, doc: Document) {
  const lessons = unit.lessons ?? [];
  const missing = lessons.filter((l: any) => typeof l !== "string").length;
  const outcomes = unit.learningOutcomes ?? [];
  const linked = outcomes.filter((o: any) => o.supports?.length).length;
  return {
    slots: lessons.length,
    missing,
    linked,
    goals: outcomes.length,
    years: yearsOf(unit, doc),
  };
}
export function coverage(doc: Document, pillar: Entity, stage: string) {
  const goals = goalsOf(pillar).filter((g) => g.stage === stage);
  const support = supportIndex(doc);
  return {
    total: goals.length,
    covered: goals.filter((g) => support.has(g.reference)).length,
  };
}
export const taskLabels: Record<string, string> = {
  B: "Modulcélok összerendelése pillér- és szakaszcélokkal",
  A1: "Üres foglalkozások megírása",
  A2: "Csak címmel rendelkező foglalkozások",
  A3: "Tanulási ívek alcímének megírása",
  A4: "Értékelési szempontok és feladathelyzetek",
  A5: "Modulcélok megírása",
  A7: "Szakaszvégi célok megírása",
  A8: "Készülő fogalmak kidolgozása",
  A9: "Tisztázandó helyek a tanulási ívben",
  C1: "Pillérbesorolás átnézése",
  C2: "Gépi jelölések átnézése",
  C3: "Óraleírások párosításának átnézése",
  C4: "Archív modulról döntés",
  C5: "Tudástári mezők átnézése",
};
export function groupedTasks(
  tasks: any[],
  doc: Document,
  by: string,
  pillar: string,
  stage: string,
  year: string,
) {
  const units = scopedUnits(doc, pillar, stage, year);
  const refs = new Set(units.map((e) => `unit/${e.id}`));
  const children = new Set(
    units.flatMap((e) =>
      (e.lessons ?? [])
        .filter((l: any) => typeof l === "string")
        .map((id: string) => `lesson/${id}`),
    ),
  );
  const strands = descendants(doc, pillar);
  const result = new Map<string, any[]>();
  for (const task of tasks) {
    const ref = task.details.entity ?? "";
    const entity = doc.entities.find((e) => `${e.type}/${e.id}` === ref);
    if (
      (pillar || stage || year) &&
      !(
        refs.has(ref) ||
        children.has(ref) ||
        (entity?.type === "strand" && (!pillar || strands.has(entity.id))) ||
        (entity?.type === "programme" &&
          units.some((u) => (entity.units ?? []).includes(u.id)))
      )
    )
      continue;
    const key =
      by === "area"
        ? ((entity?.strands ?? [])[0] ??
          (entity?.type === "strand" ? entity.id : "other"))
        : task.code;
    if (!result.has(key)) result.set(key, []);
    result.get(key)!.push(task);
  }
  return result;
}

/** Preserve stage order, optional fields and extensions when editing one goal group. */
export function replaceGoals(
  entity: Entity,
  stage: string,
  outcomes: any[],
  summary?: string,
): Entity {
  if (!stage) return { ...entity, outcomes };
  const groups = entity.stageOutcomes ?? [];
  const existing = groups.find((group: any) => group.stage === stage);
  const next = {
    ...existing,
    stage,
    outcomes,
    ...(summary === undefined ? {} : { summary }),
  };
  return {
    ...entity,
    stageOutcomes: existing
      ? groups.map((group: any) => (group.stage === stage ? next : group))
      : [...groups, next],
  };
}

/** Outcome fragments use letters followed by positive decimal groups (schema 0.7). */
export function newGoalId(): string {
  return (
    "lo-" +
    [...crypto.getRandomValues(new Uint32Array(2))]
      .map((value) => String(value || 1))
      .join("-")
  );
}
