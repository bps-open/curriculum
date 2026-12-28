import { mergeFields } from "./model";
import { ownedOutcomes } from "./outcome-context";
import type { Document, Entity } from "./workflow-model";

export type Outcome = {
  id: string;
  text: string;
  chapter?: string;
  [field: string]: any;
};
/** The stage key of goals that are not tied to a stage yet. */
export const noStage = "";

export function goalsOf(strand: any, stage: string): Outcome[] {
  return stage === noStage
    ? (strand.outcomes ?? [])
    : ((strand.stageOutcomes ?? []).find((s: any) => s.stage === stage)
        ?.outcomes ?? []);
}

/** Changes one stage's group; an empty group without a summary is dropped. */
export function withStage(
  strand: any,
  stage: string,
  change: { outcomes?: Outcome[]; summary?: string },
  order: string[],
) {
  if (stage === noStage) {
    const next = { ...strand, outcomes: change.outcomes };
    if (!change.outcomes?.length) delete next.outcomes;
    return next;
  }
  const groups: any[] = strand.stageOutcomes ?? [];
  const group = {
    ...(groups.find((s) => s.stage === stage) ?? { stage, outcomes: [] }),
    ...change,
  };
  if (!group.summary) delete group.summary;
  const rest = groups.filter((s) => s.stage !== stage);
  const stageOutcomes =
    group.outcomes.length || Object.keys(group).length > 2
      ? [...rest, group].sort(
          (a, b) => order.indexOf(a.stage) - order.indexOf(b.stage),
        )
      : rest;
  const next = { ...strand, stageOutcomes };
  if (!stageOutcomes.length) delete next.stageOutcomes;
  return next;
}

/** Goals the server would reject: they have no text. */
export function incompleteGoals(entity: any): Outcome[] {
  return (ownedOutcomes(entity) as Outcome[]).filter(
    (goal) => !goal.text?.trim(),
  );
}

/** Module chapter editing also reserves the IDs of goals outside its current list. */
export function nextGoalId(used: string[]) {
  let n = 1;
  while (used.includes("lo-" + n)) n++;
  return "lo-" + n;
}

/** The six types in the order and with the numbers the editors use. */
export const goalTypes = [
  ["Understand", "Megértés"],
  ["CanDo", "Készség"],
  ["Practice", "Gyakorlás"],
  ["Habit", "Szokás"],
  ["Attitude", "Attitűd"],
  ["Encounter", "Találkozás"],
].map(([id, name], index) => ({ id, name: `${index + 1} · ${name}` }));

export const goalTypeName = (id?: string) =>
  goalTypes.find((type) => type.id === id)?.name ?? "";

/** An emptied optional field is left out of the goal. */
export function withField(goal: Outcome, field: string, value: string) {
  const next = { ...goal, [field]: value };
  if (!value) delete next[field];
  return next;
}

/** Goals of modules and other items that build on this one. */
export function goalUses(doc: Document, reference: string) {
  return doc.entities.flatMap((owner: Entity) =>
    ownedOutcomes(owner)
      .filter((outcome) => outcome.supports?.includes(reference))
      .map((outcome) => ({ owner, outcome })),
  );
}

type Placed = { stage: string; goal: Outcome };
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
const stagesOf = (strand: any): string[] => [
  noStage,
  ...(strand.stageOutcomes ?? []).map((group: any) => group.stage),
];
export function placedGoals(strand: any): Map<string, Placed> {
  return new Map(
    stagesOf(strand).flatMap((stage) =>
      goalsOf(strand, stage).map((goal) => [goal.id, { stage, goal }]),
    ),
  );
}

/** Puts one goal into the state it has in another version of the strand. */
export function takeGoal(
  strand: any,
  id: string,
  from: any,
  order: string[],
) {
  const here = placedGoals(strand).get(id);
  const there = placedGoals(from).get(id);
  let next = strand;
  if (here)
    next = withStage(
      next,
      here.stage,
      {
        outcomes: goalsOf(next, here.stage).flatMap((goal) =>
          goal.id !== id
            ? [goal]
            : there?.stage === here.stage
              ? [there.goal]
              : [],
        ),
      },
      order,
    );
  if (there && there.stage !== here?.stage)
    next = withStage(
      next,
      there.stage,
      { outcomes: [...goalsOf(next, there.stage), there.goal] },
      order,
    );
  return next;
}

/** Merges two edits of a strand goal by goal; an undecided goal stays as it is here. */
export function mergeStrand(
  base: any,
  local: any,
  remote: any,
  order: string[],
) {
  const { result, conflicts } = mergeFields(
    { ...base, outcomes: undefined, stageOutcomes: undefined },
    { ...local, outcomes: undefined, stageOutcomes: undefined },
    { ...remote, outcomes: undefined, stageOutcomes: undefined },
  );
  delete result.outcomes;
  delete result.stageOutcomes;
  const [b, l, r] = [base, local, remote].map(placedGoals);
  const goalConflicts: string[] = [];
  const merged = new Map<string, Placed>();
  for (const id of new Set([...l.keys(), ...r.keys()])) {
    const mine = !same(l.get(id), b.get(id));
    if (mine && !same(r.get(id), b.get(id)) && !same(l.get(id), r.get(id)))
      goalConflicts.push(id);
    const winner = mine ? l.get(id) : r.get(id);
    if (winner) merged.set(id, winner);
  }
  let next = result;
  for (const stage of new Set([base, local, remote].flatMap(stagesOf))) {
    const ids = [base, local, remote].map((strand) =>
      goalsOf(strand, stage).map((goal) => goal.id),
    );
    // shortcut: when both sides reordered a stage, the order here wins; ask if it ever matters.
    const [first, second] = same(ids[1], ids[0])
      ? [ids[2], ids[1]]
      : [ids[1], ids[2]];
    const here = (id: string) => merged.get(id)?.stage === stage;
    const list = first.filter(here);
    second.forEach((id, index) => {
      if (!here(id) || list.includes(id)) return;
      const before = second
        .slice(0, index)
        .filter((other) => list.includes(other))
        .at(-1);
      list.splice(before ? list.indexOf(before) + 1 : 0, 0, id);
    });
    const outcomes = list.map((id) => merged.get(id)!.goal);
    if (stage === noStage) {
      if (outcomes.length) next = { ...next, outcomes };
      continue;
    }
    const rest = [base, local, remote].map((strand) => {
      const group = strand.stageOutcomes?.find((g: any) => g.stage === stage);
      return { ...group, stage, outcomes: undefined };
    });
    const group = mergeFields(rest[0], rest[1], rest[2]);
    if (group.conflicts.length) conflicts.push(`stage:${stage}`);
    delete group.result.outcomes;
    if (outcomes.length || Object.keys(group.result).length > 1)
      next = withStage(
        next,
        stage,
        { ...group.result, outcomes },
        order,
      );
  }
  return { result: next, conflicts, goalConflicts };
}
