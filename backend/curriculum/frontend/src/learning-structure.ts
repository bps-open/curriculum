import {
  descendantPillars,
  nodeStages,
  type MapData,
  type Node,
} from "./model";
import type { Document } from "./workflow-model";

export function orderedStages(data: MapData) {
  return Object.entries(data.stages).sort(
    (a, b) => Math.min(...a[1].yearGroups) - Math.min(...b[1].yearGroups),
  );
}
export function scopedLearningNodes(
  data: MapData,
  pillar: string,
  includeTeaching = false,
) {
  const pillars = descendantPillars(data, pillar);
  return data.nodes.filter(
    (n) =>
      (!pillar || n.pillars.some((p) => pillars.has(p))) &&
      (n.type === "concept" ||
        includeTeaching ||
        n.owner.startsWith("strand/") ||
        n.owner === "curriculum"),
  );
}
/** Explicit usesConcept edges are distinct from an owner's list of concepts. */
export function conceptUses(data: MapData, doc: Document, concept: string) {
  const direct = new Set(
    data.graph.relations
      .filter((l) => l.relation === "usesConcept" && l.target === concept)
      .map((l) => l.source),
  );
  const slug = concept.split("/")[1];
  const owners = new Set(
    doc.entities
      .filter((e) => (e.concepts ?? []).includes(slug))
      .map((e) => `${e.type}/${e.id}`),
  );
  return data.nodes
    .filter(
      (n) =>
        n.type === "outcome" &&
        (direct.has(n.reference) || owners.has(n.owner)),
    )
    .map((node) => ({ node, direct: direct.has(node.reference) }));
}
export function stageNodes(
  nodes: Node[],
  data: MapData,
  stage: string,
  year = "",
) {
  return nodes.filter(
    (n) =>
      n.type === "outcome" &&
      nodeStages(n, data).includes(stage) &&
      (!year ||
        n.years.includes(Number(year)) ||
        data.graph.placements.some(
          (p) =>
            p.outcome === n.reference &&
            (p.yearGroups.includes(Number(year)) ||
              (!!p.stage &&
                data.stages[p.stage]?.yearGroups.includes(Number(year)))),
        )),
  );
}
export function realThreadMembers(doc: Document, threadId: string) {
  // Threads are carried on entities. Do not create memberships by keyword matching.
  return new Set(
    doc.entities
      .filter((e) => (e.threads ?? []).includes(threadId))
      .map((e) => `${e.type}/${e.id}`),
  );
}
