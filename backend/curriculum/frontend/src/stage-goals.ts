import { ownedOutcomes } from "./outcome-context";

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

/** The goal keeps its id, so links and module goals stay valid. */
export function moveGoal(
  strand: any,
  id: string,
  from: string,
  to: string,
  order: string[],
) {
  const goals = goalsOf(strand, from);
  const goal = goals.find((g) => g.id === id);
  if (!goal || from === to) return strand;
  const without = withStage(
    strand,
    from,
    { outcomes: goals.filter((g) => g.id !== id) },
    order,
  );
  return withStage(
    without,
    to,
    { outcomes: [...goalsOf(without, to), goal] },
    order,
  );
}

/** Goals the server would reject: they have no text. */
export function incompleteGoals(entity: any): Outcome[] {
  return (ownedOutcomes(entity) as Outcome[]).filter(
    (goal) => !goal.text?.trim(),
  );
}
export function nextGoalId(used: string[]) {
  let n = 1;
  while (used.includes("lo-" + n)) n++;
  return "lo-" + n;
}
