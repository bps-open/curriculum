import {
  directoryEntries,
  filterEntries,
  readFilters,
} from "./directory-model";
import { strandLevelNames, type MapData } from "./model";
import type { Document } from "./workflow-model";
import { readerPillarName } from "./eq-reader";

type Pillar = MapData["pillars"][number];
type Branch = { pillar: Pillar; matched: boolean; children: Branch[] };

/** Keep recorded order and every parent path; ancestors provide search context. */
export function pillarHierarchy(
  pillars: Pillar[],
  roots: string[],
  matches: Set<string>,
): Branch[] {
  const index = new Map(pillars.map((p) => [p.id, p]));
  const visited = new Set<string>();
  const childIds = new Set(pillars.flatMap((p) => p.children));
  function branch(id: string, path: Set<string>): Branch | undefined {
    const pillar = index.get(id);
    if (!pillar || path.has(id)) return;
    visited.add(id);
    const children = pillar.children.flatMap((child) => {
      const b = branch(child, new Set([...path, id]));
      return b ? [b] : [];
    });
    return matches.has(id) || children.length
      ? { pillar, matched: matches.has(id), children }
      : undefined;
  }
  const result: Branch[] = [];
  for (const id of new Set([
    ...roots,
    ...pillars.filter((p) => !childIds.has(p.id)).map((p) => p.id),
  ])) {
    const b = branch(id, new Set());
    if (b) result.push(b);
  }
  // Preserve disconnected components without inventing a parent for them.
  for (const p of pillars)
    if (!visited.has(p.id)) {
      const b = branch(p.id, new Set());
      if (b) result.push(b);
    }
  return result;
}

export function PublicPillars({
  code = "",
  data,
  doc,
  search,
  href,
}: {
  code?: string;
  data: MapData;
  doc: Document;
  search: string;
  href: (patch: Record<string, string>, ref?: string) => string;
}) {
  const filters = readFilters(search);
  const matches = new Set(
    filterEntries(directoryEntries(data, doc).pillars, data, {
      ...filters,
      kinds: [],
    }).map((e) => e.entity!.id),
  );
  const branches = pillarHierarchy(
    data.pillars,
    doc.curriculum.strands ?? [],
    matches,
  );
  const params = new URLSearchParams(search);
  function render(branch: Branch, parent?: Pillar) {
    const p = branch.pillar;
    const count = data.nodes.filter(
      (n) => n.type === "outcome" && n.owner === "strand/" + p.id,
    ).length;
    return (
      <li
        key={p.id}
        className={
          "public-pillar-branch " +
          (!branch.matched ? "public-pillar-context" : "")
        }
      >
        <div className="public-pillar-row">
          <div>
            <span className="public-eyebrow">
              {p.level ? strandLevelNames[p.level] : "Tantervi elem"}
              {!branch.matched ? " · a találat szülője" : ""}
            </span>
            <a
              className="public-pillar-title"
              href={href({}, "strand/" + p.id)}
            >
              {readerPillarName(code, p.id, p.name)}
            </a>
            {parent && (
              <p className="public-pillar-parent">
                Szülő:{" "}
                <a href={href({}, "strand/" + parent.id)}>
                  {readerPillarName(code, parent.id, parent.name)}
                </a>
              </p>
            )}
          </div>
          <div className="public-pillar-links">
            <a href={href({}, "strand/" + p.id)}>{count} saját cél →</a>
            <a
              href={href(
                {
                  view: "",
                  dp: "",
                  pillar: "",
                  dchildren: "",
                  dq: "",
                  dpage: "",
                },
                "strand/" + p.id,
              )}
            >
              Modulvázak →
            </a>
          </div>
        </div>
        {branch.children.length > 0 && (
          <details open>
            <summary>
              {p.children.length} alárendelt elem
              {branch.children.length !== p.children.length
                ? ` · ${branch.children.length} látszik a szűrésben`
                : ""}
            </summary>
            <ul aria-label={p.name + " alárendelt elemei"}>
              {branch.children.map((b) => render(b, p))}
            </ul>
          </details>
        )}
      </li>
    );
  }
  return (
    <section
      className="public-pillar-directory"
      aria-label="Pillérek hierarchiája"
    >
      <h2>Pillérek</h2>
      <form method="get" className="public-inline-search">
        {[...params]
          .filter(([key]) => !["view", "dq", "dpage"].includes(key))
          .map(([key, value]) => (
            <input key={key} type="hidden" name={key} value={value} />
          ))}
        <input type="hidden" name="view" value="pillars" />
        <label className="sr-only" htmlFor="pillar-query">
          Keresés a pillérek között
        </label>
        <input
          id="pillar-query"
          type="search"
          name="dq"
          defaultValue={filters.query}
          placeholder="Pillér neve…"
        />
        <button type="submit">Keresés</button>
      </form>
      <p className="public-data-note">
        {matches.size} pillér
        {filters.query
          ? " találat; a szülőket is megmutatjuk."
          : " a rögzített hierarchiában."}{" "}
        <a
          href={href({
            view: "pillars",
            dq: "",
            dp: "",
            pillar: "",
            ds: "",
            stage: "",
            dc: "",
            dk: "",
            dpage: "",
          })}
        >
          Szűrés törlése
        </a>
      </p>
      <div className="public-pillar-subject">
        <span className="public-eyebrow">Tantárgy</span>
        <h3>{doc.curriculum.name ?? "Kurikulum"}</h3>
      </div>
      {branches.length ? (
        <ul className="public-pillar-tree" aria-label="Kurikulum pillérei">
          {branches.map((b) => render(b))}
        </ul>
      ) : (
        <p>Nincs találat a jelenlegi szűrésben.</p>
      )}
    </section>
  );
}
