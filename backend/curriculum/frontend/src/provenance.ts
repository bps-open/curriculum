import type { Document, Entity } from "./workflow-model";
import type { Node } from "./model";

/** Source attribution and authorship are different axes. Never infer one from the other. */
export function originOf(entity?: Entity, field?: string) {
  const p = entity?.provenance;
  const pending = !!field && (p?.unreviewedFields ?? []).includes(field);
  const labels: Record<string, string> = {
    human: "Emberi tartalom · rekordjelölés",
    "ai-assisted": "AI segítségével készült · rekordjelölés",
    "ai-generated": "AI-generált · rekordjelölés",
  };
  return {
    label: pending
      ? "Gépi kitöltés · átnézendő"
      : (labels[p?.origin] ?? "A tartalom eredete nincs rögzítve"),
    machine: pending || ["ai-assisted", "ai-generated"].includes(p?.origin),
    source: typeof entity?.source === "string" ? entity.source : "",
    craft:
      typeof entity?.source === "string" && /\bcraft\b/i.test(entity.source),
    pending,
  };
}
export function entityFor(doc: Document | undefined, reference: string) {
  const owner = reference.split("#")[0];
  return owner === "curriculum"
    ? doc?.curriculum
    : doc?.entities.find((e) => `${e.type}/${e.id}` === owner);
}
export function outcomeField(entity: Entity | undefined, node: Node) {
  const id = node.reference.split("#")[1];
  if (
    entity?.stageOutcomes?.some((s: any) =>
      s.outcomes?.some((o: any) => o.id === id),
    )
  )
    return "stageOutcomes";
  if (entity?.learningOutcomes?.some((o: any) => o.id === id))
    return "learningOutcomes";
  return node.owner === "curriculum" ? "competencyAreas" : "outcomes";
}
