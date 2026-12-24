import type { MapData } from "./model";
import type { Entry } from "./directory-model";
import {
  descendants,
  yearsOf,
  type Entity,
  type Document,
} from "./workflow-model";

export function moduleYearGroups(entity: Entity, doc: Document): number[] {
  if (entity.yearGroups?.length) return entity.yearGroups;
  if (entity.yearGroup !== undefined) return [entity.yearGroup];
  return yearsOf(entity, doc);
}
export function moduleYears(doc: Document, data: MapData) {
  return [
    ...new Set([
      ...Object.values(data.stages).flatMap((s) => s.yearGroups),
      ...doc.entities
        .filter((e) => e.type === "unit" || e.type === "programme")
        .flatMap((e) => moduleYearGroups(e, doc)),
    ]),
  ].sort((a, b) => a - b);
}
/** Keep recorded programme order; never infer a learning prerequisite from it. */
export function moduleGroups(
  doc: Document,
  entries: Entry[],
  year: string,
  years: number[],
) {
  const selected =
    year === "unassigned" ? [0] : year ? [Number(year)] : [...years, 0];
  return selected
    .map((y) => {
      const modules = entries.filter((e) =>
        y
          ? moduleYearGroups(e.entity!, doc).includes(y)
          : !moduleYearGroups(e.entity!, doc).length,
      );
      const remaining = new Map(modules.map((e) => [e.entity!.id, e]));
      const blocks: { id: string; name: string; modules: Entry[] }[] = [];
      const programmes = doc.entities.filter(
        (e) =>
          e.type === "programme" &&
          e.status !== "archived" &&
          (!y || yearsOf(e, doc).includes(y)),
      );
      const order: string[] = doc.curriculum.programmes ?? [];
      programmes.sort(
        (a, b) =>
          (order.includes(a.id) ? order.indexOf(a.id) : Infinity) -
          (order.includes(b.id) ? order.indexOf(b.id) : Infinity),
      );
      for (const p of programmes) {
        const listed: Entry[] = [];
        for (const id of p.units ?? []) {
          const entry = remaining.get(id);
          if (entry) {
            listed.push(entry);
            remaining.delete(id);
          }
        }
        if (listed.length)
          blocks.push({
            id: p.id,
            name: [
              p.name,
              ...(p.strands ?? []).map(
                (id: string) =>
                  doc.entities.find((e) => e.type === "strand" && e.id === id)
                    ?.name,
              ),
            ]
              .filter(Boolean)
              .join(" · "),
            modules: listed,
          });
      }
      if (remaining.size)
        blocks.push({
          id: "other",
          name: blocks.length ? "További modulvázak" : "",
          modules: [...remaining.values()].sort(
            (a, b) =>
              (Number(a.entity!.term) || 99) - (Number(b.entity!.term) || 99) ||
              a.name.localeCompare(b.name, "hu"),
          ),
        });
      return { year: y, blocks };
    })
    .filter((g) => g.year || g.blocks.length || year === "unassigned");
}

/** Explicit unit membership in the pillar and its descendant areas. */
export function pillarModuleGroups(doc: Document, pillar: string, year = "") {
  const strandIds = descendants(doc, pillar);
  const areaProgrammes = doc.entities.filter(
    (e) =>
      e.type === "programme" &&
      e.status !== "archived" &&
      (e.strands ?? []).some((id: string) => strandIds.has(id)),
  );
  const entries: Entry[] = doc.entities
    .filter(
      (e) =>
        e.type === "unit" &&
        e.status !== "archived" &&
        ((e.strands ?? []).some((id: string) => strandIds.has(id)) ||
          (!e.strands?.length &&
            areaProgrammes.some(
              (p) => p.units?.includes(e.id) || p.id === e.programme,
            ))),
    )
    .map((entity) => ({
      id: `unit/${entity.id}`,
      name: entity.name,
      body: "",
      pillars: entity.strands,
      stages: [],
      stageSource: "",
      concepts: [],
      entity,
    }));
  const years = [
    ...new Set(entries.flatMap((e) => moduleYearGroups(e.entity!, doc))),
  ].sort((a, b) => a - b);
  return moduleGroups(doc, entries, year, years);
}
