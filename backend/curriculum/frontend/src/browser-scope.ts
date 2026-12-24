import { ownedOutcomes } from "./outcome-context";
import type { Document } from "./workflow-model";

/** Follow the hierarchy visible in the current scope, choosing a parent only
 * when the server's target-scope projection also contains it. */
export function scopeDestination(
  source: Document | undefined,
  target: Document,
  reference: string,
  fragment: string,
  preferredParents: string[],
) {
  const visible = new Map(
    target.entities.map((entity) => [`${entity.type}/${entity.id}`, entity]),
  );
  const current = new Map(
    source?.entities.map((entity) => [`${entity.type}/${entity.id}`, entity]),
  );
  const same = visible.get(reference);
  if (same) {
    const original = current.get(reference);
    const removedGoal =
      original &&
      ownedOutcomes(original).some((goal) => goal.id === fragment) &&
      !ownedOutcomes(same).some((goal) => goal.id === fragment);
    return { reference, fragment: removedGoal ? "" : fragment };
  }
  const parents = (ref: string) => {
    const entity = current.get(ref);
    if (!entity) return [];
    const result = [
      ...(entity.strands ?? []).map((id: string) => `strand/${id}`),
    ];
    for (const parent of current.values()) {
      if (
        (entity.type === "strand" &&
          parent.type === "strand" &&
          parent.subStrands?.includes(entity.id)) ||
        (entity.type === "unit" &&
          parent.type === "programme" &&
          (parent.units?.includes(entity.id) ||
            entity.programme === parent.id)) ||
        (entity.type === "lesson" &&
          parent.type === "unit" &&
          parent.lessons?.includes(entity.id))
      ) {
        result.push(`${parent.type}/${parent.id}`);
      }
    }
    return [
      ...new Set<string>([
        ...preferredParents.filter((parent) => result.includes(parent)),
        ...result,
      ]),
    ];
  };
  const visited = new Set([reference]);
  const queue = parents(reference);
  while (queue.length) {
    const parent = queue.shift()!;
    if (visited.has(parent)) continue;
    visited.add(parent);
    if (visible.has(parent)) return { reference: parent, fragment: "" };
    queue.push(...parents(parent));
  }
  return { reference: "", fragment: "" };
}
