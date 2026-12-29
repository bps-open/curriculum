import { isHtml, toolDocument, ResourceLinks, ToolHtml } from "./ToolContent";
import { lazy, Suspense, useEffect, useMemo, type MouseEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Markdown from "./ScopedMarkdown";
import { ArrowRight, Pencil, Search } from "lucide-react";
import {
  ApiError,
  read,
  readingScope,
  scopeSearch,
  type ReadingScope,
  type Envelope,
  type Summary,
} from "./api";
import { base, useLocation, navigate } from "./router";
import {
  directoryEntries,
  filterEntries,
  readFilters,
  threadHighlights,
  placementInfo,
} from "./directory-model";
import { ChapterList } from "./OutcomeChapter";
import { PublicPillars } from "./PublicPillars";
import type { Outcome } from "./stage-goals";
import { linkTargets, outcomeContext } from "./outcome-context";
import {
  moduleGroups,
  moduleYears,
  pillarModuleGroups,
} from "./module-sequence-model";
import {
  descendants,
  moduleStats,
  type Document,
  type Entity,
} from "./workflow-model";
import {
  kinds,
  outcomeKinds,
  relationNames,
  strandLevelNames,
  wikiLinks,
  type MapData,
  type Node,
} from "./model";
import { LinkHrefContext, LinkTitleContext, ReadEntity } from "./Content";
import { Provenance } from "./OriginLabels";
import { eqCurriculum, eqPillar, readerPillarName } from "./eq-reader";
import { EqPdfLink } from "./EqPdfLink";
import { useRevisionStates } from "./Publication";
import { scopeDestination } from "./browser-scope";
import logo from "./assets/bps-logo.svg";
import "./public-browser.css";
const Directory = lazy(() =>
  import("./Directory").then((m) => ({ default: m.Directory })),
);
const Glossary = lazy(() =>
  import("./Glossary").then((m) => ({ default: m.Glossary })),
);
const LearningArc = lazy(() =>
  import("./LearningArc").then((m) => ({ default: m.LearningArc })),
);
const navigation = {
  "browse-overview": "Modulvázak",
  "goal-directory": "Tanulási eredmények",
  "concept-directory": "Fogalmak",
  pillars: "Pillérek",
  "stage-directory": "Szakaszok",
  "learning-arc": "Tanulási ív",
};

export function publicHref(
  code: string,
  search: string,
  patch: Record<string, string> = {},
  ref = "",
) {
  const params = new URLSearchParams(search);
  Object.entries(patch).forEach(([k, v]) =>
    v ? params.set(k, v) : params.delete(k),
  );
  const [owner, fragment] = ref.split("#");
  const path = owner && owner !== "curriculum" ? owner + "/" : "";
  return (
    base(code, false) +
    path +
    (params.size ? "?" + params : "") +
    (fragment ? "#" + encodeURIComponent(fragment) : "")
  );
}
function editorSearch(search: string) {
  const params = new URLSearchParams(search);
  params.delete("scope");
  params.delete("editing");
  return params.size ? "?" + params.toString() : "";
}
function text(value: string | undefined) {
  return value || "";
}

function entityQuery(
  code: string,
  kind: string,
  slug: string,
  scope: ReadingScope,
) {
  return {
    queryKey: ["reader-entity", scope, code, kind, slug],
    queryFn: () =>
      read<
        Envelope<{
          entity: Entity;
          backlinks: { reference: string; name: string }[];
        }>
      >(code + "/entities/" + kind + "/" + slug + "/", scope),
  };
}

const liveReading = {
  refetchOnWindowFocus: "always",
  refetchInterval: 30_000,
} as const;

function readingError(
  query: { data?: unknown; error: Error | null },
  live: boolean,
) {
  if (
    live &&
    query.data &&
    (!(query.error instanceof ApiError) || query.error.status >= 500)
  )
    return null;
  return query.error;
}

export function PublicBrowser() {
  const location = useLocation();
  const { code, kind, slug, search, query, fragment, view } = location;
  const scope = readingScope(search);
  const shell = window.document.getElementById("curriculum-app");
  const brandName = shell?.dataset.brandName || "Budapest School";
  const brandHome = shell?.dataset.brandHome || "https://budapestschool.org";
  const bpsBrand = brandName === "Budapest School";
  const canEdit = shell?.dataset.canEdit === "true";
  const canInternal = shell?.dataset.canInternal === "true";
  const scopedSearch = scopeSearch(scope);
  const revisions = useRevisionStates(
    code,
    scope === "preview" && canEdit && !!code,
  );
  const hasDrafts = Object.values(revisions.data?.data ?? {}).some(
    (state) => state.has_unpublished_changes,
  );
  useEffect(() => {
    if (scope !== "preview" || !canEdit) return;
    if (code && (!revisions.data || hasDrafts)) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("editing");
    url.searchParams.set("scope", "internal");
    window.location.replace(url.href);
  }, [scope, canEdit, code, revisions.data, hasDrafts]);
  const catalog = useQuery({
    queryKey: ["reader-catalog", scope],
    queryFn: () => read<Summary[]>("", scope),
    ...liveReading,
  });
  const document = useQuery({
    queryKey: ["reader-document", scope, code],
    queryFn: () => read<Document>(code + "/export/json/", scope),
    enabled: !!code,
    ...liveReading,
  });
  const map = useQuery({
    queryKey: ["reader-map", scope, code],
    queryFn: () => read<Envelope<MapData>>(code + "/map/", scope),
    enabled: !!code,
    ...liveReading,
  });
  const entity = useQuery({
    ...entityQuery(code, kind, slug, scope),
    enabled: !!(code && kind && slug),
    ...liveReading,
  });
  const client = useQueryClient();
  // Load the article a link points to while the pointer rests on it, so the
  // click swaps the content in place instead of showing a loading state.
  const prefetch = (event: { target: EventTarget }) => {
    const anchor = (event.target as Element).closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    const url = new URL(anchor.href, window.location.origin);
    const [, area, mode, target, type, id] = url.pathname.split("/");
    if (url.origin !== window.location.origin || area !== "curriculum") return;
    if (mode !== "browse" || !target || !type || !id) return;
    if (readingScope(url.search) !== scope) return;
    void client.prefetchQuery(
      entityQuery(decodeURIComponent(target), type, id, scope),
    );
  };
  const doc = document.data;
  const data = map.data?.data;
  const subject = catalog.data?.find((c) => c.code === code);
  const change = (patch: Record<string, string>) =>
    navigate(publicHref(code, search, patch));
  const open = (ref: string) => navigate(publicHref(code, search, {}, ref));
  const select = (node: Node) =>
    node.type === "outcome"
      ? navigate(publicHref(code, search, {}, node.reference))
      : navigate(
          publicHref(code, search, {}) +
            "#" +
            encodeURIComponent(node.reference),
        );
  const selected = data?.nodes.find(
    (n) =>
      n.reference === fragment ||
      (!kind && n.reference === "curriculum#" + fragment),
  );
  useEffect(() => {
    // Client-side navigation keeps the window scroll; start new content at the
    // top (or where history left it) unless a fragment picks the position.
    if (!window.location.hash)
      window.scrollTo(0, Number(window.history.state?.curriculumScroll) || 0);
  }, [code, kind, slug, search]);
  const article = entity.data?.data.entity;
  const title =
    article?.type === "strand"
      ? readerPillarName(code, article.id, article.name)
      : article?.name;
  useEffect(() => {
    const year = new URLSearchParams(search).get("dy");
    const pageTitle =
      title && kind === "strand" && year && year !== "unassigned"
        ? `${title} – ${year}. évfolyam`
        : title;
    window.document.title = [pageTitle, subject?.name, bpsBrand ? "BPS Kurikulum" : brandName]
      .filter(Boolean)
      .join(" · ");
  }, [title, subject?.name, search, kind, bpsBrand, brandName]);
  useEffect(() => {
    if (selected)
      window.document
        .getElementById("public-selected")
        ?.scrollIntoView({ block: "start" });
  }, [selected]);
  const isModule = [
    "browse-overview",
    "module-directory",
    "implementations",
    "programmes",
    "timeline",
  ].includes(view);
  const error =
    catalog.error ??
    readingError(document, true) ??
    readingError(map, true) ??
    readingError(entity, true);
  const active = isModule ? "browse-overview" : view;
  const editor =
    window.location.pathname.replace("/browse/", "/editor/") +
    editorSearch(search) +
    window.location.hash;
  const switchScope = (next: ReadingScope) =>
    publicHref(
      code,
      search,
      { scope: next === "public" ? "" : next },
      kind && slug
        ? `${kind}/${slug}${fragment ? "#" + fragment : ""}`
        : fragment
          ? `curriculum#${fragment}`
          : "",
    );
  async function followScope(
    event: MouseEvent<HTMLAnchorElement>,
    next: ReadingScope,
  ) {
    if (
      !kind ||
      !slug ||
      scope === next ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.defaultPrevented
    )
      return;
    event.preventDefault();
    const from = window.location.href;
    let href = switchScope(next);
    try {
      // Authorize and load the target projection before deciding whether the article can remain selected.
      const target = await read<Document>(code + "/export/json/", next);
      const params = new URLSearchParams(search);
      const preferred = [
        params.get("unit") && `unit/${params.get("unit")}`,
        params.get("pillar") && `strand/${params.get("pillar")}`,
      ].filter((ref): ref is string => !!ref);
      const current = `${kind}/${slug}`;
      const destination = scopeDestination(
        doc,
        target,
        current,
        fragment,
        preferred,
      );
      const chosen =
        destination.reference +
        (destination.fragment ? `#${destination.fragment}` : "");
      if (destination.reference === current) {
        const visible = new Set(
          target.entities.map((e) => `${e.type}/${e.id}`),
        );
        for (const [key, type] of [
          ["unit", "unit"],
          ["pillar", "strand"],
        ]) {
          const id = params.get(key);
          if (id && !visible.has(`${type}/${id}`)) params.delete(key);
        }
        href = publicHref(
          code,
          params.toString(),
          { scope: next === "public" ? "" : next, editing: "" },
          chosen,
        );
      } else {
        href = publicHref(
          code,
          scopeSearch(next),
          { dy: params.get("dy") || params.get("year") || "" },
          chosen,
        );
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 404)
        href = base("", false) + scopeSearch(next);
    }
    if (window.location.href === from) window.location.assign(href);
  }
  return (
    <div
      className="public-curriculum"
      onMouseOver={prefetch}
      onFocus={prefetch}
      onTouchStart={prefetch}
    >
      <a className="public-skip" href="#public-content">
        Ugrás a tartalomhoz
      </a>
      <header className="public-header">
        <a href={brandHome} aria-label={brandName}>
          {bpsBrand ? <img src={logo} alt={brandName} width="162" height="56" /> : <strong>{brandName}</strong>}
        </a>
        <a className="public-site-title" href={base("", false) + scopedSearch}>
          Kurikulumok<span>Megosztjuk, amit a tanulásról tudunk.</span>
        </a>
        <nav aria-label="Weboldal">
          <a href={base("", false) + scopedSearch}>Tantárgyak</a>
          <a href="#public-search">Keresés</a>
          <a href={publicHref(code, scopedSearch, { view: "glossary" })}>
            Fogalomtár
          </a>
          {canEdit && !kind && (
            <a
              className="public-editor-link"
              href={editor}
              aria-label="Megnyitás szerkesztésre"
              title="Megnyitás szerkesztésre"
            >
              <Pencil size={17} /> Szerkesztés
            </a>
          )}
          {!canInternal && <a href={switchScope("internal")}>BPS belépés</a>}
        </nav>
      </header>
      <main id="public-content">
        {(canInternal || canEdit) && (
          <nav className="public-scope" aria-label="Olvasói mód">
            <a
              aria-current={scope === "public" ? "page" : undefined}
              href={switchScope("public")}
              onClick={(event) => void followScope(event, "public")}
            >
              Nyilvános
            </a>
            {canInternal && (
              <a
                aria-current={scope === "internal" ? "page" : undefined}
                href={switchScope("internal")}
                onClick={(event) => void followScope(event, "internal")}
              >
                BPS belső
              </a>
            )}
          </nav>
        )}
        {(scope === "internal" || (scope === "preview" && hasDrafts)) && (
          <p role="status" className="public-message">
            {scope === "preview"
              ? "Szerkesztői előnézet – a legutóbbi mentett piszkozatok"
              : "BPS belső nézet – a közzétett tananyagok"}
          </p>
        )}

        <nav className="public-breadcrumb" aria-label="Morzsanavigáció">
          <a href={base("", false) + scopedSearch}>Kurikulumok</a>
          {subject && (
            <>
              <span>/</span>
              <a href={base(code, false) + scopedSearch}>{subject.name}</a>
            </>
          )}
          {kind && (
            <>
              <span>/</span>
              <span>{kinds[kind] ?? "Tartalom"}</span>
            </>
          )}
        </nav>
        {!kind && view !== "search" && view !== "glossary" && (
          <section className="public-hero">
            <p className="public-eyebrow">{brandName.toUpperCase()} · KURIKULUM</p>
            <h1>
              {subject?.name || (bpsBrand ? "Mit tanulunk a Budapest Schoolban?" : "Fedezd fel a kurikulumokat!")}
              {subject &&
                new URLSearchParams(search).get("dy") &&
                new URLSearchParams(search).get("dy") !== "unassigned" &&
                ` – ${new URLSearchParams(search).get("dy")}. évfolyam`}
              <span className="public-red-dot">.</span>
            </h1>
            <p>
              {subject
                ? "Nézd meg, melyik évfolyamon mivel foglalkozunk. Böngéssz a modulvázak között, vagy fedezd fel a mögöttük álló célokat és fogalmakat."
                : "Tanulási célok, egymásra épülő ismeretek és tanítási ötletek. Szabadon böngészhető tananyagok tanároknak, szülőknek és minden kíváncsi érdeklődőnek."}
            </p>
          </section>
        )}
        {code && !kind && view !== "search" && (
          <nav className="public-tabs" aria-label="A tantárgy tartalma">
            {Object.entries(navigation).map(([key, label]) => (
              <a
                key={key}
                aria-current={active === key ? "page" : undefined}
                href={publicHref(code, search, { view: key })}
              >
                {label}
              </a>
            ))}
          </nav>
        )}
        {error ? (
          <p role="alert" className="public-message">
            Nem sikerült betölteni az oldalt: {error.message}
          </p>
        ) : catalog.isPending || (code && (!doc || !data)) ? (
          <p role="status" className="public-message">
            A kurikulum betöltése…
          </p>
        ) : view === "search" && !kind ? (
          <PublicSearch
            catalog={catalog.data ?? []}
            query={query}
            scope={scope}
          />
        ) : view === "glossary" && !kind ? (
          <div className="public-reading">
            <Suspense fallback={<p>Betöltés…</p>}>
              <Glossary />
            </Suspense>
          </div>
        ) : !code ? (
          <section className="public-subjects">
            <div className="public-section-heading">
              <h2>Válassz tantárgyat</h2>
              <p>
                A tantárgyakon belül évfolyam és tanulási terület szerint is
                kereshetsz.
              </p>
            </div>
            {catalog.data?.map((c, index) => (
              <a
                className="public-subject-row"
                href={base(c.code, false) + scopedSearch}
                key={c.code}
              >
                <span className="public-subject-number">0{index + 1}</span>
                <div>
                  <h3>{c.name}</h3>
                  <p>{c.subtitle}</p>
                </div>
                <ArrowRight size={28} />
              </a>
            ))}
          </section>
        ) : kind && slug ? (
          entity.isPending ? (
            <p role="status">A tartalom betöltése…</p>
          ) : entity.data && doc ? (
            <PublicArticle
              entity={entity.data.data.entity}
              fragment={fragment}
              data={data}
              backlinks={entity.data.data.backlinks}
              doc={doc}
              code={code}
              search={search}
            />
          ) : null
        ) : doc &&
          data &&
          selected?.owner === "curriculum" &&
          selected.stage ? (
          <PublicOutcome
            node={selected}
            data={data}
            doc={doc}
            code={code}
            search={search}
          />
        ) : doc && data ? (
          isModule ? (
            <>
              <PublicModules
                data={data}
                doc={doc}
                code={code}
                search={search}
              />
              {!!doc.curriculum.stageOutcomes?.length && (
                <section className="public-reading" id="results">
                  <h2>Tantárgyi szakaszcélok</h2>
                  {doc.curriculum.stageOutcomes.map(
                    (group: { stage: string; outcomes: Outcome[] }) => (
                      <section key={group.stage}>
                        <h3>{data.stages[group.stage]?.name ?? group.stage}</h3>
                        <ChapterList goals={group.outcomes} heading="h4">
                          {(outcome) => (
                            <li key={outcome.id}>
                              <a
                                href={publicHref(
                                  code,
                                  search,
                                  {},
                                  "curriculum#" + outcome.id,
                                )}
                              >
                                {outcome.text}
                              </a>
                            </li>
                          )}
                        </ChapterList>
                      </section>
                    ),
                  )}
                </section>
              )}
            </>
          ) : view === "pillars" || view === "overview" ? (
            <PublicPillars
              code={code}
              data={data}
              doc={doc}
              search={search}
              href={(patch, ref) => publicHref(code, search, patch, ref)}
            />
          ) : (
            <div className="public-reading">
              <Suspense fallback={<p>Betöltés…</p>}>
                {[
                  "learning-arc",
                  "progression",
                  "concepts",
                  "prerequisites",
                ].includes(view) ? (
                  <LearningArc
                    data={data}
                    doc={doc}
                    pillar={location.pillar}
                    stage={location.stage}
                    year={location.year}
                    view={view}
                    editing={false}
                    select={select}
                    selected={selected}
                    go={(next, patch) => change({ view: next, ...patch })}
                    create={() => {}}
                  />
                ) : (
                  <Directory
                    data={data}
                    doc={doc}
                    code={code}
                    view={
                      view === "map" || view === "outcomes" || view === "goals"
                        ? "goal-directory"
                        : view === "stages"
                          ? "stage-directory"
                          : view === "overview"
                            ? "pillars"
                            : view
                    }
                    search={search}
                    editing={false}
                    describeOutcome={(node) => {
                      const level = ownerStrandLevel(node.owner, data);
                      const c = outcomeContext(node, doc, level);
                      return `${c.scope} · ${c.owner?.name ?? node.owner}`;
                    }}
                    change={change}
                    open={open}
                    select={select}
                    selected={selected}
                    create={() => {}}
                  />
                )}
              </Suspense>
              {selected && (
                <PublicConnections
                  node={selected}
                  doc={doc}
                  data={data}
                  code={code}
                  search={search}
                />
              )}
            </div>
          )
        ) : null}
      </main>
      <section className="public-search-band">
        <div>
          <h2>Mit keresel a tananyagban?</h2>
          <p>
            Keress minden tantárgy céljai, fogalmai és foglalkozásai között.
          </p>
        </div>
        <form action={base("", false)} method="get">
          <input type="hidden" name="view" value="search" />
          {scope !== "public" && (
            <input type="hidden" name="scope" value={scope} />
          )}
          <label className="sr-only" htmlFor="public-search">
            Keresés minden kurikulumban
          </label>
          <input
            id="public-search"
            name="q"
            type="search"
            defaultValue={query}
            placeholder="Például: érzelmek, visszajelzés…"
          />
          <button type="submit" aria-label="Keresés">
            <Search size={22} />
          </button>
        </form>
      </section>
      <footer className="public-footer">
        <a href={brandHome}>{brandName}</a>
        <p>Közösen építjük a tanulás jövőjét.</p>
        <a href={publicHref(code, scopedSearch, { view: "glossary" })}>
          Fogalmak és adatmodell
        </a>
        {canEdit && <a href={editor}>Kurikulum szerkesztése</a>}
      </footer>
    </div>
  );
}

export function PublicModules({
  data,
  doc,
  code,
  search,
}: {
  data: MapData;
  doc: Document;
  code: string;
  search: string;
}) {
  const entries = useMemo(() => directoryEntries(data, doc), [data, doc]);
  const filters = readFilters(search);
  const p = new URLSearchParams(search);
  const year = p.get("dy") || p.get("year") || "";
  const years = moduleYears(doc, data).filter(
    (y) =>
      !filters.stages.length ||
      filters.stages.some((s) => data.stages[s]?.yearGroups.includes(y)),
  );
  const rows = filterEntries(entries.modules, data, { ...filters, kinds: [] });
  const groups = moduleGroups(doc, rows, year, years);
  const highlighted = filters.thread
    ? threadHighlights(doc, filters.thread)
    : new Set<string>();
  const href = (patch: Record<string, string>) =>
    publicHref(code, search, { view: "browse-overview", ...patch });
  const toggle = (value: string) =>
    href({
      dp: (filters.pillars.includes(value)
        ? filters.pillars.filter((v) => v !== value)
        : [...filters.pillars, value]
      ).join(","),
      pillar: "",
    });
  return (
    <div className="public-module-layout">
      <aside className="public-filters" aria-label="Modulok szűrése">
        <h2>Találd meg, amit keresel</h2>
        <details open>
          <summary>Évfolyam</summary>
          <div className="public-years">
            <a
              className={!year ? "selected" : ""}
              href={href({ dy: "", year: "" })}
            >
              Mind
            </a>
            {years.map((y) => (
              <a
                key={y}
                className={year === String(y) ? "selected" : ""}
                aria-current={year === String(y) ? "true" : undefined}
                href={href({ dy: String(y), year: "" })}
                aria-label={`${y}. évfolyam`}
              >
                {y}.
              </a>
            ))}
          </div>
          <a
            className="public-small-link"
            href={href({ dy: "unassigned", year: "" })}
          >
            Évfolyamhoz még nem rendelt
          </a>
        </details>
        <details>
          <summary>Pedagógiai szakasz</summary>
          <a
            className="public-filter-option"
            href={href({ ds: "", stage: "", dy: "", year: "" })}
          >
            Minden szakasz
          </a>
          {Object.entries(data.stages).map(([id, s]) => (
            <a
              className={
                "public-filter-option " +
                (filters.stages.includes(id) ? "selected" : "")
              }
              key={id}
              href={href({ ds: id, stage: "", dy: "", year: "" })}
            >
              {s.yearGroups.join("–")}. évfolyam · {s.name}
            </a>
          ))}
        </details>
        <details open={filters.pillars.length > 0}>
          <summary>Tanulási terület / pillér</summary>
          {data.pillars.map((s) => (
            <a
              className="public-filter-option"
              aria-current={filters.pillars.includes(s.id) ? "true" : undefined}
              key={s.id}
              href={
                year
                  ? publicHref(
                      code,
                      scopeSearch(readingScope(search)),
                      { dy: year },
                      `strand/${s.id}`,
                    )
                  : toggle(s.id)
              }
            >
              <span
                className={
                  "public-check " +
                  (filters.pillars.includes(s.id) ? "selected" : "")
                }
                aria-hidden="true"
              >
                {filters.pillars.includes(s.id) ? "✓" : ""}
              </span>
              {readerPillarName(code, s.id, s.name)}
            </a>
          ))}
        </details>
        <details open={!!filters.thread}>
          <summary>Tanulási szál kiemelése</summary>
          <a className="public-filter-option" href={href({ dthread: "" })}>
            Nincs kiemelés
          </a>
          {doc.entities
            .filter((e) => e.type === "thread")
            .map((e) => (
              <a
                key={e.id}
                className={
                  "public-filter-option " +
                  (filters.thread === e.id ? "selected" : "")
                }
                href={href({ dthread: e.id })}
              >
                {e.name}
              </a>
            ))}
          {!doc.entities.some((e) => e.type === "thread") && (
            <p>Még nincs rögzített tanulási szál.</p>
          )}
        </details>
        <a
          className="public-small-link"
          href={base(code, false) + scopeSearch(readingScope(search))}
        >
          Szűrők törlése
        </a>
      </aside>
      <div className="public-module-list">
        <div className="public-list-heading">
          <div>
            <p className="public-eyebrow">MODULSOROZAT</p>
            <h2>
              {year && year !== "unassigned"
                ? `${year}. évfolyam modulvázai`
                : "Modulvázak évfolyamonként"}
            </h2>
          </div>
          <span>
            {
              new Set(
                groups.flatMap((g) =>
                  g.blocks.flatMap((b) => b.modules.map((m) => m.id)),
                ),
              ).size
            }{" "}
            modul a szűrésben
          </span>
        </div>
        <nav
          className="public-pillar-links"
          aria-label="Pillérek évfolyamonként"
        >
          {data.pillars
            .filter(
              (p) =>
                !data.pillars.some((parent) => parent.children.includes(p.id)),
            )
            .map((p) => (
              <a
                key={p.id}
                href={publicHref(
                  code,
                  scopeSearch(readingScope(search)),
                  { dy: year },
                  `strand/${p.id}`,
                )}
              >
                {readerPillarName(code, p.id, p.name)}
              </a>
            ))}
        </nav>
        <form
          className="public-inline-search"
          action={base(code, false)}
          method="get"
        >
          {[...p]
            .filter(([k]) => !["dq", "dpage", "view"].includes(k))
            .map(([k, v]) => (
              <input type="hidden" name={k} value={v} key={k} />
            ))}
          <input type="hidden" name="view" value="browse-overview" />
          <label className="sr-only" htmlFor="module-query">
            Keresés a modulvázak között
          </label>
          <input
            id="module-query"
            type="search"
            name="dq"
            defaultValue={filters.query}
            placeholder="Modul keresése cím vagy leírás alapján"
          />
          <button type="submit">Keresés</button>
        </form>
        {groups.map((g) => (
          <section className="public-year-section" key={g.year}>
            <h3>
              {g.year ? `${g.year}. évfolyam` : "Évfolyamhoz még nem rendelt"}
            </h3>
            {g.blocks.map((block) => (
              <div key={block.id}>
                {block.name && <p className="public-programme">{block.name}</p>}
                <ol className="public-unit-list">
                  {block.modules.map((entry, index) => {
                    const e = entry.entity!;
                    const stats = moduleStats(e, doc);
                    return (
                      <li
                        className={
                          highlighted.has(entry.id)
                            ? "public-thread-highlight"
                            : ""
                        }
                        key={entry.id}
                      >
                        <span className="public-unit-index">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <div>
                          <a
                            className="public-unit-title"
                            href={publicHref(code, search, {}, entry.id)}
                          >
                            {entry.name}
                          </a>
                          <p className="public-unit-meta">
                            {[
                              e.term && `${e.term}. trimeszter`,
                              `${stats.slots} foglalkozáshely`,
                              `${(e.learningOutcomes ?? []).length} saját tanulási eredmény`,
                              e.duration?.text,
                              e.status === "archived" && "Archív",
                              highlighted.has(entry.id) &&
                                "A kijelölt tanulási szál része",
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <div className="public-unit-summary">
                            <Markdown>{entry.body}</Markdown>
                          </div>
                          <Provenance compact entity={e} field="summary" />
                        </div>
                        <a
                          className="public-unit-arrow"
                          href={publicHref(code, search, {}, entry.id)}
                          aria-label={`Modul megnyitása: ${entry.name}`}
                        >
                          <ArrowRight size={21} />
                        </a>
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
            {!g.blocks.length && (
              <p className="public-empty">
                Ehhez az évfolyamhoz a jelenlegi feltételekkel még nincs
                modulváz.
              </p>
            )}
          </section>
        ))}
        {!groups.length && (
          <p className="public-empty">
            Nincs találat. Módosítsd a keresést vagy a szűrést.
          </p>
        )}
        <p className="public-data-note">
          A sorrend a rögzített modulterveket követi. Egy közös tanulási szál
          önmagában nem jelent előfeltételt.
        </p>
      </div>
    </div>
  );
}

export function PublicArticle({
  entity,
  fragment = "",
  data,
  backlinks = [],
  doc,
  code,
  search,
}: {
  entity: Entity;
  fragment?: string;
  data?: MapData;
  backlinks?: { reference: string; name: string }[];
  doc: Document;
  code: string;
  search: string;
}) {
  const e = useMemo(() => toolDocument(entity), [entity]);
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id)
      window.document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, [e.id, fragment]);
  const reference = (type: string, id: string) =>
    publicHref(code, search, {}, type + "/" + id);
  const linkHref = (ref: string) =>
    publicHref(code, scopeSearch(readingScope(search)), {}, ref);
  const name = (type: string, id: string) =>
    doc.entities.find((v) => v.type === type && v.id === id)?.name ?? id;
  const linkTitle = useMemo(() => {
    const targets = linkTargets(doc);
    return (ref: string) => targets.get(ref)?.title;
  }, [doc]);
  const year = new URLSearchParams(search).get("dy") || "";
  const pillarYears = e.type === "strand" ? pillarModuleGroups(doc, e.id) : [];
  const relatedGroups = year
    ? pillarYears.filter((g) =>
        g.year ? String(g.year) === year : year === "unassigned",
      )
    : pillarYears;
  const years =
    data && e.type === "strand"
      ? moduleYears(doc, data)
      : pillarYears.map((g) => g.year).filter(Boolean);
  const pillarPage = (targetYear: string, id = e.id) =>
    publicHref(
      code,
      scopeSearch(readingScope(search)),
      { dy: targetYear },
      `strand/${id}`,
    );
  const area = e.type === "strand" ? descendants(doc, e.id) : new Set<string>();
  const children = (e.subStrands ?? []).flatMap(
    (id: string) =>
      doc.entities.find((v) => v.type === "strand" && v.id === id) ?? [],
  );
  const areaGoals =
    data?.nodes.filter(
      (n) =>
        n.type === "outcome" &&
        n.owner.startsWith("strand/") &&
        area.has(n.owner.slice(7)),
    ) ?? [];
  const annualGoals = areaGoals.filter((n) =>
    data?.graph.placements.some(
      (p) => p.outcome === n.reference && p.yearGroups.includes(Number(year)),
    ),
  );
  const stageGoals = areaGoals.filter(
    (n) =>
      !annualGoals.includes(n) &&
      ((n.stage && data?.stages[n.stage]?.yearGroups.includes(Number(year))) ||
        data?.graph.placements.some(
          (p) =>
            p.outcome === n.reference &&
            !p.yearGroups.length &&
            p.stage &&
            data.stages[p.stage]?.yearGroups.includes(Number(year)),
        )),
  );
  const resources = doc.entities.filter(
    (v) =>
      ["concept", "tool", "activity"].includes(v.type) &&
      (v.strands ?? []).some((id: string) => area.has(id)),
  );
  const relatedReferences = new Set(
    pillarYears.flatMap((g) =>
      g.blocks.flatMap((b) => b.modules.map((m) => m.id)),
    ),
  );
  const otherBacklinks = backlinks.filter(
    (b) => !relatedReferences.has(b.reference),
  );
  const outcomes = [...(e.learningOutcomes ?? []), ...(e.outcomes ?? [])];
  const owner = e.type + "/" + e.id;
  const owned = new Set(
    data?.nodes.filter((n) => n.owner === owner).map((n) => n.reference),
  );
  const relations =
    data?.graph.relations.filter(
      (r) => owned.has(r.source) || owned.has(r.target),
    ) ?? [];
  const nodeName = (ref: string) =>
    data?.nodes.find((n) => n.reference === ref)?.name ?? ref;
  const main = [
    "body",
    "summary",
    ...(e.body ? [] : ["description"]),
    "learningOutcomes",
    "outcomes",
    "lessons",
    "rubric",
    "concepts",
    "tools",
    "priorKnowledge",
  ];
  const sourceKeys = [
    "source",
    "provenance",
    "sources",
    "sourceUrl",
    "status",
    "visibility",
    "tags",
  ];
  const extra = Object.fromEntries(
    Object.entries(e).filter(
      ([key]) =>
        !main.includes(key) &&
        !sourceKeys.includes(key) &&
        !(
          e.type === "strand" &&
          (key === "subStrands" || (year && key === "stageOutcomes"))
        ),
    ),
  );
  const sources = Object.fromEntries(
    Object.entries(e).filter(
      ([key]) =>
        sourceKeys.includes(key) && !["source", "provenance"].includes(key),
    ),
  );
  const sections = [
    ...(e.type === "strand" && (e.body || e.description)
      ? [["vision", "Vízió"]]
      : []),
    ...(e.type === "strand"
      ? [["related-modules", "Évfolyamok és modulvázak"]]
      : []),
    ...(e.type === "strand" && year
      ? [["annual-goals", "Évfolyam céljai"]]
      : []),
    ...(e.type === "strand" && children.length
      ? [["areas", "Fejlesztési területek"]]
      : []),
    ...(e.type === "strand" &&
    (resources.length || (code === eqCurriculum && e.id === eqPillar))
      ? [["knowledge", "Tudástár"]]
      : []),
    ...(code === eqCurriculum && e.type === "strand" && e.id === eqPillar
      ? [["pdf", "Teljes modulgyűjtemény PDF-ben"]]
      : []),
    ...(outcomes.length ? [["results", "Tanulási eredmények"]] : []),
    ...(e.lessons?.length ? [["lessons", "Foglalkozások"]] : []),
    ...(e.concepts?.length || e.tools?.length
      ? [["concepts", "Fogalmak és eszközök"]]
      : []),
    ...(e.priorKnowledge?.length ? [["prior", "Előzetes tudás"]] : []),
    ...(e.rubric?.length ? [["rubric", "Értékelési rubrika"]] : []),
  ];
  const focused = data?.nodes.find(
    (n) => n.type === "outcome" && n.reference === `${owner}#${fragment}`,
  );
  if (focused && data) {
    return (
      <PublicOutcome
        node={focused}
        data={data}
        doc={doc}
        code={code}
        search={search}
      />
    );
  }
  const parentPillar = new URLSearchParams(search).get("pillar");
  const parentUnit = new URLSearchParams(search).get("unit");
  const backReference =
    e.type === "lesson" && parentUnit
      ? `unit/${parentUnit}`
      : e.type !== "strand" && parentPillar
        ? `strand/${parentPillar}`
        : "";
  const backHref = backReference.startsWith("strand/")
    ? pillarPage(year, parentPillar!)
    : publicHref(
        code,
        search,
        {
          view:
            new URLSearchParams(search).get("view") ||
            (e.type === "unit" ? "browse-overview" : "pillars"),
          ...(parentUnit ? { unit: "" } : {}),
        },
        backReference,
      );
  const hero = (
    <section className="public-article-hero">
      <p className="public-eyebrow">
        {strandLabel(`${e.type}/${e.id}`, data) ?? kinds[e.type] ?? "Kurikulum"}
        {e.yearGroup ? ` · ${e.yearGroup}. évfolyam` : ""}
        {e.term ? ` · ${e.term}. trimeszter` : ""}
      </p>
      <h1>
        {e.type === "strand" ? readerPillarName(code, e.id, e.name) : e.name}
        {e.type === "strand" &&
          year &&
          (year === "unassigned"
            ? " – Évfolyam nélkül"
            : ` – ${year}. évfolyam`)}
      </h1>
      {window.document.getElementById("curriculum-app")?.dataset.canEdit ===
        "true" && (
        <a
          className="public-editor-link"
          href={
            base(code, true) +
            owner +
            "/" +
            editorSearch(search) +
            window.location.hash
          }
          aria-label="Megnyitás szerkesztésre"
          title="Megnyitás szerkesztésre"
        >
          <Pencil size={17} /> Szerkesztés
        </a>
      )}
      {e.summary && (
        <>
          <Markdown>{wikiLinks(e.summary, linkHref, linkTitle)}</Markdown>
          <Provenance compact entity={e} field="summary" />
        </>
      )}
      {e.type === "strand" && (
        <nav className="public-years" aria-label="Pillér évfolyamai">
          <a
            className={!year ? "selected" : ""}
            aria-current={!year ? "page" : undefined}
            href={pillarPage("")}
          >
            Minden évfolyam
          </a>
          {years.map((y) => (
            <a
              className={year === String(y) ? "selected" : ""}
              aria-current={year === String(y) ? "page" : undefined}
              key={y}
              href={pillarPage(String(y))}
            >
              {y}. évfolyam
            </a>
          ))}
          {pillarYears.some((group) => !group.year) && (
            <a
              className={year === "unassigned" ? "selected" : ""}
              aria-current={year === "unassigned" ? "page" : undefined}
              href={pillarPage("unassigned")}
            >
              Évfolyam nélkül
            </a>
          )}
        </nav>
      )}
      <a className="public-back-link" href={backHref}>
        {new URLSearchParams(search).get("view") === "search"
          ? "← Vissza a találatokhoz"
          : backReference.startsWith("unit/")
            ? "← Vissza a modulvázhoz"
            : backReference
              ? "← Vissza a pillérhez"
              : "← Vissza a tantárgyhoz"}
      </a>
    </section>
  );
  return (
    <>
      {hero}
      <div className="public-article-layout">
        <aside className="public-toc">
          <h2>Ezen az oldalon</h2>
          {sections.map(([id, label]) => (
            <a key={id} href={"#" + id}>
              {label}
            </a>
          ))}
          {relations.length > 0 && (
            <a href="#connections">Tanulási kapcsolatok</a>
          )}
          {otherBacklinks.length > 0 && (
            <a href="#backlinks">Kapcsolódó tartalmak</a>
          )}
          <a href="#sources">Források és további adatok</a>
        </aside>
        <LinkHrefContext.Provider value={linkHref}>
          <LinkTitleContext.Provider value={linkTitle}>
            <article className="public-article">
              {(e.body || e.description) && (
                <div
                  className="public-introduction"
                  id={e.type === "strand" ? "vision" : undefined}
                >
                  {e.type === "tool" && e.body && isHtml(e.body) ? <ToolHtml value={e.body} href={linkHref} title={linkTitle} /> : <Markdown>
                    {wikiLinks(
                      text(e.body || e.description),
                      linkHref,
                      linkTitle,
                    )}
                  </Markdown>}
                  <Provenance
                    compact
                    entity={e}
                    field={e.body ? "body" : "description"}
                  />
                </div>
              )}
              {e.type === "strand" && (
                <>
                  {year && year !== "unassigned" && (
                    <section id="annual-goals">
                      <h2>Az évfolyam rögzített tanulási céljai</h2>
                      {annualGoals.length ? (
                        <ul className="public-related">
                          {annualGoals.map((goal) => (
                            <li key={goal.reference}>
                              <a
                                href={publicHref(
                                  code,
                                  search,
                                  {},
                                  goal.reference,
                                )}
                              >
                                {goal.name}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>
                          Ehhez az évfolyamhoz még nincs külön tanulási cél
                          rögzítve.
                        </p>
                      )}
                      {!!stageGoals.length && (
                        <>
                          <h3>Szakaszvégi célok</h3>
                          <ul className="public-related">
                            {stageGoals.map((goal) => (
                              <li key={goal.reference}>
                                <a
                                  href={publicHref(
                                    code,
                                    search,
                                    {},
                                    goal.reference,
                                  )}
                                >
                                  {goal.name}
                                </a>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </section>
                  )}
                  {children.length > 0 && (
                    <section id="areas">
                      <h2>Fejlesztési területek</h2>
                      <ul className="public-related">
                        {children.map((child: Entity) => (
                          <li key={child.id}>
                            <a href={pillarPage(year, child.id)}>
                              {child.name}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  <section
                    id="related-modules"
                    aria-labelledby="related-modules-title"
                  >
                    <span id="tanulasi-ivek" />
                    <h2 id="related-modules-title">Évfolyamok és modulvázak</h2>
                    <p>
                      {
                        new Set(
                          relatedGroups.flatMap((g) =>
                            g.blocks.flatMap((b) => b.modules.map((m) => m.id)),
                          ),
                        ).size
                      }{" "}
                      modul a pillérhez és fejlesztési területeihez rendelve.
                    </p>
                    {relatedGroups.some((g) => g.blocks.length) ? (
                      relatedGroups.map((group) => (
                        <div className="public-pillar-modules" key={group.year}>
                          <h3>
                            <a
                              href={pillarPage(
                                group.year ? String(group.year) : "unassigned",
                              )}
                            >
                              {group.year
                                ? `${group.year}. évfolyam`
                                : "Évfolyamhoz még nem rendelt"}
                            </a>
                          </h3>
                          {group.blocks.map((block) => (
                            <div key={block.id}>
                              {block.name && (
                                <p className="public-programme">
                                  {block.id !== "other" ? (
                                    <a href={reference("programme", block.id)}>
                                      {block.name}
                                    </a>
                                  ) : (
                                    block.name
                                  )}
                                </p>
                              )}
                              <ol className="public-related">
                                {block.modules.map((module) => (
                                  <li key={module.id}>
                                    <a
                                      href={publicHref(
                                        code,
                                        search,
                                        { pillar: e.id },
                                        module.id,
                                      )}
                                    >
                                      {module.name}
                                    </a>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          ))}
                        </div>
                      ))
                    ) : (
                      <p className="public-empty">
                        Ehhez a pillérhez még nincs modulváz rögzítve.
                      </p>
                    )}
                  </section>
                  {code === eqCurriculum && e.id === eqPillar && <EqPdfLink />}
                  {(resources.length > 0 ||
                    (code === eqCurriculum && e.id === eqPillar)) && (
                    <section id="knowledge">
                      <span id="tudastar" />
                      <h2>Tudástár</h2>
                      {resources.length ? (
                        <ul className="public-related">
                          {resources.map((resource) => (
                            <li key={`${resource.type}/${resource.id}`}>
                              <a href={reference(resource.type, resource.id)}>
                                {resource.name}
                              </a>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>Nincs elérhető tudástári elem.</p>
                      )}
                    </section>
                  )}
                </>
              )}
              {outcomes.length > 0 && !(e.type === "strand" && year) && (
                <section id="results">
                  <h2>
                    {e.type === "unit"
                      ? "A modul saját tanulási eredményei"
                      : e.type === "strand"
                        ? "A pillér tanulási eredményei"
                        : "Mit lehet megtanulni?"}
                  </h2>
                  {e.type === "unit" && (
                    <p>
                      A modul saját céljaihoz külön rögzítjük, melyik pillércélt
                      szolgálják.
                    </p>
                  )}
                  <ChapterList goals={outcomes} className="public-outcomes">
                    {(o) => (
                      <li id={o.id} key={o.id}>
                        <span>
                          {outcomeKinds[o.kind] ?? "Tanulási eredmény"}
                        </span>
                        <p>{o.text}</p>
                        <a
                          className="public-small-link"
                          href={publicHref(
                            code,
                            search,
                            {},
                            `${owner}#${o.id}`,
                          )}
                        >
                          Eredmény és kapcsolatai →
                        </a>
                        <ReadEntity
                          entity={Object.fromEntries(
                            Object.entries(o).filter(
                              ([key]) => !["id", "text", "kind", "chapter"].includes(key),
                            ),
                          )}
                          code={code}
                        />
                      </li>
                    )}
                  </ChapterList>
                </section>
              )}
              {e.lessons?.length > 0 && (
                <section id="lessons">
                  <h2>Foglalkozások</h2>
                  <ol className="public-lesson-list">
                    {e.lessons.map((l: any, index: number) => (
                      <li key={index}>
                        <span>{index + 1}.</span>
                        {typeof l === "string" ? (
                          <a
                            href={publicHref(
                              code,
                              search,
                              { unit: e.id },
                              `lesson/${l}`,
                            )}
                          >
                            {name("lesson", l)} <ArrowRight size={17} />
                          </a>
                        ) : (
                          <p>{l.note || "Kidolgozásra váró foglalkozás"}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {(e.concepts?.length || e.tools?.length) > 0 && (
                <section id="concepts">
                  <h2>Fogalmak és eszközök</h2>
                  <ul className="public-related">
                    {["concept", "tool"].flatMap((type) =>
                      (e[type === "concept" ? "concepts" : "tools"] ?? []).map(
                        (id: string) => (
                          <li key={type + id}>
                            <a href={reference(type, id)}>{name(type, id)} ↗</a>
                          </li>
                        ),
                      ),
                    )}
                  </ul>
                </section>
              )}
              {e.priorKnowledge?.length > 0 && (
                <section id="prior">
                  <ReadEntity
                    entity={{ priorKnowledge: e.priorKnowledge }}
                    code={code}
                  />
                </section>
              )}
              {e.rubric?.length > 0 && (
                <section id="rubric">
                  <ReadEntity entity={{ rubric: e.rubric }} code={code} />
                </section>
              )}
              {relations.length > 0 && (
                <section id="connections">
                  <h2>Tanulási kapcsolatok</h2>
                  <ul className="public-related">
                    {relations.map((r, i) => (
                      <li key={i}>
                        <a href={publicHref(code, search, {}, r.source)}>
                          {nodeName(r.source)}
                        </a>
                        <p className="public-relation-name">
                          {relationNames[r.relation] ?? r.relation} →
                        </p>
                        <a href={publicHref(code, search, {}, r.target)}>
                          {nodeName(r.target)}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              {otherBacklinks.length > 0 && (
                <section id="backlinks">
                  <h2>Innen hivatkoznak rá</h2>
                  <ul className="public-related">
                    {otherBacklinks.map((b) => (
                      <li key={b.reference}>
                        <a href={publicHref(code, search, {}, b.reference)}>
                          {b.name}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section className="public-additional-content">
                {e.type === "tool" && e.resources?.length > 0 && <ResourceLinks resources={e.resources} />}
                <ReadEntity entity={extra} code={code} />
              </section>
              <details id="sources" className="public-source-details">
                <summary>Források és további adatok</summary>
                <Provenance entity={e} />
                <ReadEntity entity={sources} code={code} />
              </details>
            </article>
          </LinkTitleContext.Provider>
        </LinkHrefContext.Provider>
      </div>
    </>
  );
}
export function PublicOutcome({
  node,
  doc,
  data,
  code,
  search,
}: {
  node: Node;
  doc: Document;
  data: MapData;
  code: string;
  search: string;
}) {
  const context = outcomeContext(node, doc, ownerStrandLevel(node.owner, data));
  const owner = context.owner;
  const placement = placementInfo(node, data);
  const label = (ref: string) =>
    data.nodes.find((n) => n.reference === ref)?.name ??
    doc.entities.find((e) => `${e.type}/${e.id}` === ref)?.name ??
    ref;
  const href = (ref: string) => publicHref(code, search, {}, ref);
  const links = data.graph.relations.filter(
    (r) => r.source === node.reference || r.target === node.reference,
  );
  const ownerKind =
    strandLabel(node.owner, data) ?? kinds[owner?.type ?? ""] ?? "Tantárgy";
  const parentPillars =
    owner?.type === "strand"
      ? data.pillars.filter((p) => p.children.includes(owner.id))
      : [];
  return (
    <>
      <section
        className="public-article-hero public-outcome-hero"
        id={node.reference.split("#")[1]}
      >
        <p className="public-eyebrow">
          {context.scope} ·{" "}
          {outcomeKinds[node.kind ?? ""] ?? "Tanulási eredmény"}
        </p>
        <p className="public-owner-trail">
          {parentPillars.map((p) => (
            <span key={p.id}>
              <a href={href("strand/" + p.id)}>{p.name}</a> /{" "}
            </span>
          ))}
          <a href={href(node.owner)}>
            {ownerKind}: {owner?.name ?? node.owner}
          </a>
        </p>
        {context.chapter && <p>{context.chapter}</p>}
        <h1>{node.name}</h1>
        <p>
          {owner?.type === "strand"
            ? "A modulok saját eredményei ehhez a tantervi célhoz kapcsolhatók."
            : owner?.type === "unit"
              ? "Ez a modul saját tanulási eredménye. Alább látható, melyik célhoz kapcsolták."
              : "Az eredmény a fent megnevezett tartalomhoz tartozik."}
        </p>
        <a
          className="public-back-link"
          href={
            (node.owner === "curriculum"
              ? publicHref(
                  code,
                  search,
                  { view: "browse-overview" },
                  node.owner,
                )
              : href(node.owner)) + "#results"
          }
        >
          {ownerKind} összes tanulási eredménye →
        </a>
      </section>
      <div className="public-outcome-body">
        {context.goal && (
          <LinkHrefContext.Provider
            value={(ref) =>
              publicHref(code, scopeSearch(readingScope(search)), {}, ref)
            }
          >
            <ReadEntity entity={{ "x-bps-goal": context.goal }} code={code} />
          </LinkHrefContext.Provider>
        )}
        <section>
          <h2>Mikor tanuljuk?</h2>
          {placement.stages.length ? (
            <>
              <ul className="public-related">
                {placement.stages.map((id) => (
                  <li key={id}>
                    <a
                      href={publicHref(code, search, {
                        view: "goal-directory",
                        ds: id,
                        dy: "",
                        year: "",
                        dpage: "",
                      })}
                    >
                      {data.stages[id]?.name ?? id} ·{" "}
                      {data.stages[id]?.yearGroups.join("–")}. évfolyam
                    </a>
                  </li>
                ))}
              </ul>
              <p className="public-data-note">{placement.source}</p>
            </>
          ) : (
            <p>
              Ehhez az eredményhez még nincs pedagógiai szakasz vagy évfolyam
              rögzítve.
            </p>
          )}
        </section>
        {owner?.type === "strand" || node.owner === "curriculum" ? (
          <section>
            <h2>Mely modulok dolgoznak ezért?</h2>
            {context.modules.length ? (
              <ul className="public-related">
                {context.modules.map((m) => (
                  <li key={m.reference}>
                    <a href={href(m.reference)}>
                      {m.owner.name} · {m.outcome.text}
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Ehhez a célhoz még nincs moduleredmény hozzárendelve.</p>
            )}
            {owner?.type === "strand" && (
              <a
                href={publicHref(
                  code,
                  scopeSearch(readingScope(search)),
                  { dy: new URLSearchParams(search).get("dy") ?? "" },
                  node.owner,
                )}
              >
                {owner.name} modulvázai →
              </a>
            )}
          </section>
        ) : (
          <section>
            <h2>Mely célokat szolgálja?</h2>
            {context.supports.length ? (
              <ul className="public-related">
                {context.supports.map((ref) => (
                  <li key={ref}>
                    <a href={href(ref)}>{label(ref)}</a>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Még nincs rögzítve, melyik célt szolgálja.</p>
            )}
          </section>
        )}
        <section>
          <h2>Fogalmak, előfeltételek és továbblépés</h2>
          {links.length ? (
            <ul className="public-related">
              {links.map((r, i) => {
                const ref = r.source === node.reference ? r.target : r.source;
                return (
                  <li key={i}>
                    <span>
                      {r.source === node.reference ? "Innen" : "Ide"} ·{" "}
                      {relationNames[r.relation] ?? r.relation}
                    </span>
                    <br />
                    <a href={href(ref)}>{label(ref)}</a>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p>
              Ehhez az eredményhez még nincsenek ilyen kapcsolatok rögzítve.
            </p>
          )}
        </section>
        <nav
          className="public-outcome-actions"
          aria-label="Továbblépés a tanulási eredményből"
        >
          <a
            href={publicHref(code, search, {
              view: "goal-directory",
              dp: owner?.type === "strand" ? owner.id : "",
              pillar: "",
              dpage: "",
              dq: "",
            })}
          >
            Kapcsolódó célok böngészése →
          </a>
          {window.document.getElementById("curriculum-app")?.dataset.canEdit ===
            "true" && (
            <a
              href={
                node.owner === "curriculum"
                  ? base(code, true) + "?view=metadata"
                  : base(code, true) +
                    node.owner +
                    "/#" +
                    encodeURIComponent(node.reference.split("#")[1] ?? "")
              }
            >
              Megnyitás szerkesztésre →
            </a>
          )}
        </nav>
        {owner && <Provenance entity={owner} />}
      </div>
    </>
  );
}

function ownerStrandLevel(owner: string, data?: MapData) {
  const [kind, id] = owner.split("/");
  if (kind === "strand")
    return data?.pillars.find((pillar) => pillar.id === id)?.level;
}

function strandLabel(owner: string, data?: MapData) {
  const level = ownerStrandLevel(owner, data);
  return level && strandLevelNames[level];
}

function PublicConnections({
  node,
  doc,
  data,
  code,
  search,
}: {
  node: Node;
  doc: Document;
  data: MapData;
  code: string;
  search: string;
}) {
  if (node.type === "outcome")
    return (
      <section id="public-selected">
        <PublicOutcome
          node={node}
          doc={doc}
          data={data}
          code={code}
          search={search}
        />
      </section>
    );
  const links = data.graph.relations.filter(
    (r) => r.source === node.reference || r.target === node.reference,
  );
  return (
    <section id="public-selected" className="public-connections">
      <p className="public-eyebrow">
        {outcomeKinds[node.kind ?? ""] ?? kinds[node.type]}
      </p>
      <h2>{node.name}</h2>
      <a href={publicHref(code, search, {}, node.reference)}>
        Megnyitás a forrástartalomban →
      </a>
      <h3>Rögzített kapcsolatok</h3>
      {links.length ? (
        <ul>
          {links.map((r, i) => {
            const ref = r.source === node.reference ? r.target : r.source;
            return (
              <li key={i}>
                <span>
                  {r.source === node.reference ? "Kimenő" : "Bejövő"} ·{" "}
                  {relationNames[r.relation] ?? r.relation}
                </span>
                <a href={publicHref(code, search, {}, ref)}>
                  {data.nodes.find((n) => n.reference === ref)?.name ?? ref}
                </a>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>Még nincs rögzített kapcsolat.</p>
      )}
    </section>
  );
}
function PublicSearch({
  catalog,
  query,
  scope,
}: {
  catalog: Summary[];
  query: string;
  scope: ReadingScope;
}) {
  const p = new URLSearchParams(window.location.search);
  const page = Math.max(1, Number(p.get("page")) || 1);
  const result = useQuery({
    queryKey: ["reader-search", scope, query, page, catalog.map((c) => c.code)],
    queryFn: () =>
      Promise.all(
        catalog.map(async (c) => ({
          ...(await read<any>(
            c.code +
              "/entities/?" +
              new URLSearchParams({ q: query, page: String(page) }),
            scope,
          )),
          subject: c,
        })),
      ),
  });
  return (
    <div className="public-reading">
      <h1>Keresési találatok</h1>
      <p>„{query}” · minden tantárgyban, teljes szövegre</p>
      {result.isPending ? (
        <p role="status">Keresés…</p>
      ) : result.error ? (
        <p role="alert">{result.error.message}</p>
      ) : (
        result.data?.map((g) => (
          <section key={g.subject.code}>
            <h2>
              {g.subject.name} <small>{g.count} találat</small>
            </h2>
            {g.results.map((e: any) => (
              <a
                className="public-search-result"
                key={e.reference}
                href={publicHref(
                  g.subject.code,
                  window.location.search,
                  {},
                  e.reference,
                )}
              >
                <p>{kinds[e.type]}</p>
                <h3>{e.name}</h3>
                <p>{e.snippet}</p>
              </a>
            ))}
          </section>
        ))
      )}
      <nav className="public-pagination" aria-label="Találati oldalak">
        {page > 1 && (
          <a
            href={
              "?" +
              new URLSearchParams({
                view: "search",
                q: query,
                page: String(page - 1),
                ...(scope === "public" ? {} : { scope }),
              })
            }
          >
            ← Előző
          </a>
        )}
        <span>{page}. oldal</span>
        {result.data?.some((g) => g.count > page * g.page_size) && (
          <a
            href={
              "?" +
              new URLSearchParams({
                view: "search",
                q: query,
                page: String(page + 1),
                ...(scope === "public" ? {} : { scope }),
              })
            }
          >
            Következő →
          </a>
        )}
      </nav>
    </div>
  );
}
