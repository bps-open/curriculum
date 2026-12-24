import {
  descendantPillars,
  nodeStages,
  type MapData,
  type Node,
} from "./model";
import { conceptUses, realThreadMembers } from "./learning-structure";
import { moduleYearGroups } from "./module-sequence-model";
import { yearsOf, type Document, type Entity } from "./workflow-model";

export const directoryViews: Record<string, string> = {
  "browse-overview": "Modulok",
  pillars: "Pillérek",
  "stage-directory": "Szakaszok",
  "goal-directory": "Célok",
  "concept-directory": "Fogalmak",
  "module-directory": "Modulok",
};
export type Filters = {
  pillars: string[];
  stages: string[];
  kinds: string[];
  concepts: string[];
  query: string;
  children: boolean;
  page: number;
  thread: string;
};
export function readFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const values = (key: string, fallback = "") => [
    ...new Set((p.get(key) ?? fallback).split(",").filter(Boolean)),
  ];
  return {
    pillars: values("dp", p.get("pillar") ?? ""),
    stages: values("ds", p.get("stage") ?? ""),
    kinds: values("dk"),
    concepts: values("dc"),
    query: p.get("dq") ?? "",
    children: p.get("dchildren") !== "0",
    page: Math.max(1, Number(p.get("dpage")) || 1),
    thread: p.get("dthread") ?? "",
  };
}
export const fold = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("hu");
export type Entry = {
  id: string;
  name: string;
  body: string;
  pillars: string[];
  stages: string[];
  stageSource: string;
  node?: Node;
  entity?: Entity;
  kind?: string;
  concepts: string[];
};
/** Explicit placements take precedence over the legacy year/programme grouping. */
export function placementInfo(
  node: Node,
  data: MapData,
): { stages: string[]; source: string } {
  const direct = new Set(node.stage ? [node.stage] : []);
  for (const p of data.graph.placements.filter(
    (p) => p.outcome === node.reference,
  )) {
    if (p.stage) direct.add(p.stage);
    for (const [id, s] of Object.entries(data.stages))
      if (s.yearGroups.some((y) => p.yearGroups.includes(y))) direct.add(id);
  }
  if (direct.size)
    return {
      stages: [...direct],
      source: "Rögzített szakaszcél vagy tanulási elhelyezés",
    };
  return {
    stages: nodeStages(node, data),
    source: nodeStages(node, data).length
      ? "Évfolyam/programme alapján csoportosítva"
      : "Szakaszhoz még nincs rendelve",
  };
}
export function directoryEntries(data: MapData, doc: Document) {
  const entityIndex = new Map(
    doc.entities.map((e) => [`${e.type}/${e.id}`, e]),
  );
  const concepts = new Map(
    data.nodes
      .filter((n) => n.type === "concept")
      .map((n) => [n.reference, conceptUses(data, doc, n.reference)]),
  );
  const membership = (node: Node) => {
    const owner = entityIndex.get(node.owner);
    if (owner?.type === "strand") return [owner.id];
    if (owner?.strands?.length) return owner.strands as string[];
    // The map includes ancestor memberships; retain the most specific ones.
    return node.pillars.filter(
      (id) =>
        !node.pillars.some(
          (other) => other !== id && descendantPillars(data, id).has(other),
        ),
    );
  };
  const goals: Entry[] = data.nodes
    .filter((n) => n.type === "outcome")
    .map((node) => {
      const info = placementInfo(node, data);
      const owner = entityIndex.get(node.owner);
      return {
        id: node.reference,
        name: node.name,
        body: owner?.summary ?? "",
        pillars: membership(node),
        stages: info.stages,
        stageSource: info.source,
        node,
        kind: node.kind,
        concepts: [...concepts]
          .filter(([, uses]) =>
            uses.some((u) => u.node.reference === node.reference),
          )
          .map(([ref]) => ref),
      };
    });
  const conceptEntries: Entry[] = data.nodes
    .filter((n) => n.type === "concept")
    .map((node) => {
      const uses = concepts.get(node.reference) ?? [];
      const entity = entityIndex.get(node.reference);
      return {
        id: node.reference,
        name: node.name,
        body: entity?.summary || entity?.body || "",
        entity,
        node,
        pillars: [
          ...new Set([
            ...membership(node),
            ...uses.flatMap((u) => membership(u.node)),
          ]),
        ],
        stages: [
          ...new Set([
            ...nodeStages(node, data),
            ...uses.flatMap((u) => placementInfo(u.node, data).stages),
          ]),
        ],
        stageSource:
          "Saját bevezetési év vagy rögzített cél-/tartalmi használat; nem új szakasz-hozzárendelés",
        concepts: [node.reference],
      };
    });
  const entities = (type: string): Entry[] =>
    doc.entities
      .filter((e) => e.type === type)
      .map((entity) => {
        const own = goals.filter(
          (g) => g.node?.owner === `${entity.type}/${entity.id}`,
        );
        const years =
          type === "unit"
            ? moduleYearGroups(entity, doc)
            : yearsOf(entity, doc);
        return {
          id: `${entity.type}/${entity.id}`,
          name: entity.name,
          body: entity.summary || entity.description || "",
          entity,
          pillars: type === "strand" ? [entity.id] : (entity.strands ?? []),
          stages: [
            ...new Set([
              ...(type === "unit" ? [] : own.flatMap((g) => g.stages)),
              ...Object.entries(data.stages)
                .filter(([, s]) => s.yearGroups.some((y) => years.includes(y)))
                .map(([id]) => id),
            ]),
          ],
          stageSource: "Rögzített célok vagy évfolyam/programme alapján",
          concepts: (entity.concepts ?? []).map(
            (id: string) => `concept/${id}`,
          ),
        };
      });
  const pillars = entities("strand").map((p) => ({
    ...p,
    stages: [
      ...new Set(
        goals
          .filter((g) =>
            g.pillars.some((id) =>
              descendantPillars(data, p.entity!.id).has(id),
            ),
          )
          .flatMap((g) => g.stages),
      ),
    ],
  }));
  const stages: Entry[] = Object.entries(data.stages).map(([id, stage]) => ({
    id: `stage/${id}`,
    name: stage.name + ` (${stage.yearGroups.join("–")}. évfolyam)`,
    body: doc.vocabularies.stages?.[id]?.summary ?? "",
    pillars: [
      ...new Set(
        goals.filter((g) => g.stages.includes(id)).flatMap((g) => g.pillars),
      ),
    ],
    stages: [id],
    stageSource: "A kurikulum szakaszszótára",
    concepts: [
      ...new Set(
        goals.filter((g) => g.stages.includes(id)).flatMap((g) => g.concepts),
      ),
    ],
  }));
  return {
    goals,
    concepts: conceptEntries,
    pillars,
    stages,
    modules: entities("unit"),
  };
}
export function filterEntries(entries: Entry[], data: MapData, f: Filters) {
  const pillars = new Set(
    f.pillars.flatMap((id) =>
      f.children ? [...descendantPillars(data, id)] : [id],
    ),
  );
  const words = fold(f.query).trim().split(/\s+/).filter(Boolean);
  return entries
    .filter(
      (e) =>
        (!pillars.size || e.pillars.some((id) => pillars.has(id))) &&
        (!f.stages.length ||
          f.stages.some((id) =>
            id === "unassigned" ? !e.stages.length : e.stages.includes(id),
          )) &&
        (!f.kinds.length ||
          !e.node ||
          e.node.type !== "outcome" ||
          f.kinds.includes(e.kind ?? "")) &&
        (!f.concepts.length ||
          e.concepts.some((id) => f.concepts.includes(id))) &&
        words.every((w) => fold(e.name + " " + e.body).includes(w)),
    )
    .sort((a, b) => a.name.localeCompare(b.name, "hu"));
}
export function threadHighlights(doc: Document, thread: string) {
  return realThreadMembers(doc, thread);
}
