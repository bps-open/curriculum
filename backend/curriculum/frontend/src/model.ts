export type Node = {
  reference: string;
  name: string;
  type: "concept" | "outcome";
  kind?: string;
  owner: string;
  pillars: string[];
  years: number[];
  stage?: string;
  supports?: string[];
  introducedInYear?: number;
};
export type Link = {
  id?: string;
  source: string;
  target: string;
  relation: string;
  rationale?: string;
  reviewed?: boolean;
};
export type Placement = {
  id?: string;
  outcome: string;
  stage?: string | null;
  yearGroups: number[];
  depth: string;
  rationale?: string;
};
export type Graph = { version: 1; relations: Link[]; placements: Placement[] };
export const strandLevelNames = {
  pillar: "Pillér",
  developmentArea: "Fejlesztési terület",
  topic: "Téma",
};
export type StrandLevel = keyof typeof strandLevelNames;
export type MapData = {
  nodes: Node[];
  graph: Graph;
  pillars: {
    id: string;
    name: string;
    children: string[];
    level?: StrandLevel;
  }[];
  stages: Record<string, { name: string; yearGroups: number[] }>;
  conceptRelations: { source: string; target: string; relation: string }[];
  priorKnowledge: {
    owner: string;
    name: string;
    items: { text?: string; ref?: string }[];
  }[];
};
export const kinds: Record<string, string> = {
  strand: "Pillér",
  programme: "Tanulási ív",
  unit: "Modul",
  lesson: "Foglalkozás",
  activity: "Gyakorlat",
  concept: "Fogalom",
  tool: "Eszköz",
  thread: "Tanulási szál",
};
export const outcomeKinds: Record<string, string> = {
  knowledge: "Ismeret",
  understanding: "Megértés",
  skill: "Készség",
  attitude: "Attitűd",
  habit: "Szokás",
};
export const relationNames: Record<string, string> = {
  requires: "Szükséges előfeltétel",
  recommended: "Ajánlott előzetes tudás",
  usesConcept: "Kapcsolódó fogalom",
  progressesTo: "Következő fejlődési lépés",
  broader: "Tágabb fogalom",
  related: "Kapcsolódó fogalom",
};
export const depths: Record<string, string> = {
  introduce: "Bevezetés",
  deepen: "Elmélyítés",
  apply: "Alkalmazás",
  transfer: "Új helyzetben használat",
};
export const views: Record<string, string> = {
  "browse-overview": "Modulok",
  plan: "Tantervi fa",
  pillars: "Pillérek",
  "stage-directory": "Szakaszok",
  "goal-directory": "Célok",
  "concept-directory": "Fogalmak",
  "module-directory": "Modulok",
  "learning-arc": "Tanulási ív",
  overview: "Áttekintés és lefedettség",
  goals: "Pillér- és szakaszcélok",
  stages: "Szakaszok",
  mapping: "Összerendelés",
  programmes: "Tanulási ívek",
  timeline: "Tanulási ívek",
  map: "Tanulási térkép",
  outcomes: "Tanulási eredmények",
  concepts: "Fogalmi háló",
  prerequisites: "Előfeltételek",
  progression: "Tanulási ív és fejlődési utak",
  implementations: "Modulok és foglalkozások",
  tools: "Eszközök",
  tasks: "Teendők",
  publications: "Kiadványok",
  history: "Változástörténet",
  publication: "Közzé nem tett módosítások",
  "eq-tablazat": "EQ szerkesztői táblázat",
  metadata: "Kurikulum beállításai",
  glossary: "Fogalomtár és adatmodell",
};
export function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);
}
export function descendantPillars(data: MapData, pillar: string) {
  const result = new Set([pillar]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const p of data.pillars)
      if (result.has(p.id))
        for (const child of p.children)
          if (!result.has(child)) {
            result.add(child);
            changed = true;
          }
  }
  return result;
}
export function nodeStages(node: Node, data: MapData): string[] {
  const stages = new Set<string>(node.stage ? [node.stage] : []);
  const years = new Set(node.years);
  if (node.introducedInYear !== undefined) years.add(node.introducedInYear);
  for (const placement of data.graph.placements.filter(
    (p) => p.outcome === node.reference,
  )) {
    if (placement.stage) stages.add(placement.stage);
    for (const year of placement.yearGroups) years.add(year);
  }
  for (const [key, stage] of Object.entries(data.stages))
    if (stage.yearGroups.some((year) => years.has(year))) stages.add(key);
  return [...stages];
}
export function filteredNodes(
  data: MapData,
  pillar: string,
  year: string,
  stage = "",
) {
  const pillars = descendantPillars(data, pillar);
  return data.nodes.filter(
    (node) =>
      (!pillar || node.pillars.some((p) => pillars.has(p))) &&
      (!stage ||
        (stage === "unassigned"
          ? nodeStages(node, data).length === 0
          : nodeStages(node, data).includes(stage))) &&
      (!year ||
        node.years.includes(Number(year)) ||
        data.graph.placements.some(
          (p) =>
            p.outcome === node.reference &&
            (p.yearGroups.includes(Number(year)) ||
              (p.stage &&
                data.stages[p.stage]?.yearGroups.includes(Number(year)))),
        ) ||
        (node.type === "concept" && node.introducedInYear === Number(year))),
  );
}
export function newValue(schema: any, defs: any): any {
  const s = resolveSchema(schema, defs);
  if (s.const !== undefined) return s.const;
  if (s.default !== undefined) return structuredClone(s.default);
  const firstVariant = resolveSchema(s.oneOf?.[0], defs);
  if (firstVariant.properties?.type?.const !== undefined)
    return newValue(firstVariant, defs);
  if (s.enum) return s.enum[0];
  if (s.type === "array") return [];
  if (s.type === "object" || s.properties)
    return Object.fromEntries(
      (s.required ?? []).map((key: string) => [
        key,
        newValue(s.properties?.[key] ?? {}, defs),
      ]),
    );
  if (s.type === "boolean") return false;
  if (s.type === "integer" || s.type === "number") return s.minimum ?? 0;
  return "";
}
export function resolveSchema(schema: any, defs: any): any {
  return schema?.$ref
    ? resolveSchema(defs[schema.$ref.split("/").pop()], defs)
    : (schema ?? {});
}
/** `title` gives the target's current name for links without their own label. */
export function wikiLinks(
  text: string,
  destination: string | ((ref: string) => string),
  title?: (ref: string) => string | undefined,
) {
  return text.replace(
    /(```[\s\S]*?```|`[^`]*`)|\[\[((?:strand|programme|unit|lesson|activity|concept|tool|thread)\/[a-z0-9-]+|curriculum)(#[a-z]+(?:-[0-9]+)+)?(?:\|([^\]]+))?\]\]/g,
    (full, code, ref, fragment = "", label) => {
      if (code) return full;
      const name = title?.(ref + fragment)?.replace(/[\\[\]]/g, "\\$&");
      const path = ref === "curriculum" ? "" : ref + "/";
      const href = typeof destination === "function"
        ? destination(ref + fragment)
        : destination + path + fragment;
      return `[${label ?? name ?? ref}](${href})`;
    },
  );
}
export function mergeFields(base: any, local: any, remote: any) {
  const result = { ...remote };
  const conflicts: string[] = [];
  for (const key of new Set([
    ...Object.keys(base),
    ...Object.keys(local),
    ...Object.keys(remote),
  ])) {
    const same = (a: any, b: any) => JSON.stringify(a) === JSON.stringify(b);
    if (same(local[key], base[key])) continue;
    if (!same(remote[key], base[key]) && !same(local[key], remote[key]))
      conflicts.push(key);
    if (key in local) result[key] = local[key];
    else delete result[key];
  }
  return { result, conflicts };
}

export function entityView(kind: string) {
  return kind === "concept"
    ? "concepts"
    : kind === "tool"
      ? "tools"
      : kind === "strand"
        ? "plan"
        : kind === "programme"
          ? "programmes"
          : ["unit", "lesson", "activity", "thread"].includes(kind)
            ? "implementations"
            : "map";
}
export function contentHref(
  root: string,
  reference: string,
  search: string,
  list?: { type: string; scope: string; page: number },
) {
  const params = new URLSearchParams(search);
  const [owner, fragment] = reference.split("#");
  if (!params.has("view")) params.set("view", entityView(owner.split("/")[0]));
  if (list) {
    params.set("type", list.type);
    params.set("scope", list.scope);
    params.set("page", String(list.page));
  }
  return (
    root +
    (owner === "curriculum" ? "" : owner + "/") +
    "?" +
    params +
    (fragment ? "#" + encodeURIComponent(fragment) : "")
  );
}
