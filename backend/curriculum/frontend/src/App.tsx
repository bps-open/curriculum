import {
  CommandSearch,
  AppFrame,
  ContextSidebar,
  NavigationItem,
} from "@bps/ui/react";
import {
  AdminFormPage,
  AdminPageHeader,
  Button,
  Field,
  Input,
  PublishBar,
  PublishBarSlot,
  Select,
  useAutosave,
} from "@bps/ui/react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CircleHelp, Eye, Globe, PanelRight, Search } from "lucide-react";
import { ApiError, type Envelope, type Summary, read, write } from "./api";
import { type Choice, fieldLabel, SchemaField } from "./SchemaForm";
import { ownedOutcomes } from "./outcome-context";
import {
  Content,
  ErrorPanel,
  isSaveConflict,
  NewEntity,
  NewOutcome,
  SaveConflict,
  useDirty,
  useSavedRefresh,
} from "./Content";
import { Inspector, LearningMap } from "./LearningMap";
import { SectionMenu, menuView, sectionOf } from "./EditorNavigation";
import { ToolPages, Tools } from "./Tools";
import { Publications } from "./Publications";
import { CurriculumTree, curriculumTree, strandLevel } from "./CurriculumTree";
const Workflow = lazy(() =>
  import("./WorkflowViews").then((module) => ({ default: module.Workflow })),
);
const GroupedTasks = lazy(() =>
  import("./WorkflowViews").then((module) => ({
    default: module.GroupedTasks,
  })),
);
import { workflowViews, type Document } from "./workflow-model";
import { LearningArc, learningViews } from "./LearningArc";
import { ScopeFilters, ViewHeader } from "./ViewHeader";
import { mergeFields, nodeStages } from "./model";
import { CurriculumCatalog } from "./ModuleSequence";
import { type MapData, views, kinds, contentHref } from "./model";
import { base, canNavigate, navigate, useLocation } from "./router";
import { directoryViews, readFilters } from "./directory-model";
import { eqCurriculum, eqReaderHref } from "./eq-reader";
import { EqModuleTable, eqTableView } from "./EqModuleTable";
import {
  changedReferences,
  lastSaved,
  PublicationBadge,
  PublicationQueue,
  PublishDialog,
  useRevisionStates,
  WithdrawDialog,
} from "./Publication";
const Directory = lazy(() =>
  import("./Directory").then((module) => ({ default: module.Directory })),
);
const Glossary = lazy(() =>
  import("./Glossary").then((module) => ({ default: module.Glossary })),
);

/** Views narrowed by pillar, stage and year; directories have their own filters. */
const scopedViews = [
  ...workflowViews,
  ...learningViews,
  "map",
  "outcomes",
  "progression",
  "implementations",
  "search",
  "tasks",
];

const root = document.getElementById("curriculum-app");
const brandName = root?.dataset.brandName || "Budapest School";
export const editing = root?.dataset.mode === "editor";
const allowed = root?.dataset.canEdit === "true";

/** The shell only waits for the data the current view actually renders.
 *
 * Editor forms fall back to empty schema/choice lists, so they must not block
 * the whole workspace with a full-screen loading state.
 */
export function isLoading(state: {
  code: string;
  catalogPending: boolean;
  hasMap: boolean;
  needsDocument: boolean;
  hasDocument: boolean;
}) {
  if (state.catalogPending && !state.code) return true;
  if (!state.code) return false;
  return !state.hasMap || (state.needsDocument && !state.hasDocument);
}

export function App() {
  const location = useLocation();
  const { code, kind, slug, pillar, stage, year, view, query, search } =
    location;
  const publicationPage = editing && view === "publications" && !kind;
  const [panel, setPanel] = useState(true);
  const [creating, setCreating] = useState<
    "outcome" | "entity" | "topic" | null
  >(null);
  const [message, setMessage] = useState("");
  const [newType, setNewType] = useState("unit");
  const client = useQueryClient();
  const catalog = useQuery({
    queryKey: ["catalog", editing],
    queryFn: () => read<Summary[]>("", editing),
    placeholderData: (previous) => previous,
    staleTime: 300_000,
  });
  const map = useQuery({
    queryKey: ["curriculum", code, "map", editing],
    queryFn: () => read<Envelope<MapData>>(code + "/map/", editing),
    enabled: !!code && !publicationPage,
  });
  const sourceDocument = useQuery({
    queryKey: ["curriculum", code, "workflow-document", editing],
    queryFn: () => read<Document>(code + "/export/json/", editing),
    enabled: !!code && !publicationPage,
  });
  const schema = useQuery({
    queryKey: ["curriculum-schema"],
    queryFn: () => read<Envelope<any>>("schema/", true),
    enabled: editing,
  });
  const needsDocument =
    kind === "strand" ||
    (editing && kind === "unit") ||
    !!directoryViews[view] ||
    learningViews.includes(view) ||
    ["tools", "plan", "publication", eqTableView].includes(view);
  const needsChoices =
    editing &&
    !!code &&
    (!!creating || !!(kind && slug) || ["metadata", "plan"].includes(view));
  const choices = useQuery({
    queryKey: ["curriculum", code, "choices"],
    queryFn: () => read<Envelope<Choice[]>>(code + "/choices/", true),
    enabled: needsChoices,
  });
  useEffect(() => {
    const workspace = document.getElementById("workspace");
    if (workspace)
      workspace.scrollTop = Number(window.history.state?.curriculumScroll) || 0;
  }, [code, kind, slug, view, search]);
  useEffect(() => {
    if (kind && location.fragment) {
      const id = location.fragment;
      const timer = setTimeout(
        () => document.getElementById(id)?.scrollIntoView({ block: "center" }),
        150,
      );
      return () => clearTimeout(timer);
    }
  }, [kind, location.fragment]);
  const data = map.data?.data;
  const selected = data?.nodes.find(
    (n) =>
      n.reference === location.fragment ||
      n.reference === kind + "/" + slug + "#" + location.fragment,
  );
  useEffect(() => {
    if (panel && selected) {
      const inspector = document.getElementById("learning-inspector");
      inspector?.focus({ preventScroll: true });
      if (inspector) inspector.scrollTop = 0;
    }
  }, [selected, panel]);
  function url(changes: Record<string, string>) {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries({
      view,
      pillar,
      year,
      stage,
      q: query,
      ...changes,
    }))
      params.set(key, value);
    if (
      (changes.view && changes.view !== view) ||
      ("q" in changes && changes.q !== query)
    )
      for (const key of ["page", "type", "scope"]) params.delete(key);
    if (["pillar", "stage", "year"].some((key) => key in changes))
      params.delete("page");
    if (
      !("unit" in changes) &&
      (["pillar", "stage", "year"].some((key) => key in changes) ||
        (changes.view && changes.view !== view))
    )
      params.delete("unit");
    for (const [k, v] of [...params]) if (!v) params.delete(k);
    return base(code, editing) + "?" + params;
  }
  function change(changes: Record<string, string>) {
    setCreating(null);
    navigate(url(changes));
  }
  function openOwner(ref: string) {
    if (ref.split("#")[0] === "curriculum") {
      navigate(url({ view: editing ? "metadata" : "browse-overview" }));
      return;
    }
    navigate(contentHref(base(code, editing), ref, window.location.search));
  }
  function selectNode(node: MapData["nodes"][number]) {
    setPanel(true);
    const stages = data ? nodeStages(node, data) : [];
    navigate(
      url(
        !directoryViews[view] && stages.length && !stages.includes(stage)
          ? { stage: stages[0], year: "" }
          : {},
      ) +
        "#" +
        encodeURIComponent(node.reference),
    );
  }
  async function saveGraph(graph: any) {
    setMessage("");
    await write(code + "/map/", "PUT", map.data!.revision, { graph });
    await client.invalidateQueries({ queryKey: ["curriculum", code] });
    setMessage("A tanulási háló piszkozata mentve.");
  }
  const navView = menuView(view, kind);
  const section = sectionOf(navView);
  const plan =
    editing && (kind === "strand" || (view === "plan" && !kind))
      ? sourceDocument.data
      : undefined;
  // The tree opens with its first pillar; every other level has its own address.
  const firstPillar =
    plan && !kind ? curriculumTree(plan).rows[0]?.strand.id : undefined;
  const openKind = firstPillar ? "strand" : kind;
  const openSlug = firstPillar ?? slug;
  const openStrand = plan?.entities.find(
    (e) => e.type === "strand" && e.id === openSlug,
  );
  const scopeFilters = data &&
    !kind &&
    !creating &&
    scopedViews.includes(view) &&
    // The goals of a chosen pillar have their own area and stage filter.
    !(view === "goals" && pillar) && (
      <div className="filter-row" role="group" aria-label="Szűrés">
        <Field className="field">
          <span>Pillér vagy témakör</span>
          <Select
            value={pillar}
            onChange={(e) => change({ pillar: e.target.value })}
          >
            <option value="">Minden pillér</option>
            {data?.pillars.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field className="field">
          <span>Pedagógiai szakasz</span>
          <Select
            aria-label="Pedagógiai szakasz"
            value={stage}
            onChange={(e) => change({ stage: e.target.value, year: "" })}
          >
            <option value="">Minden szakasz</option>
            <option value="unassigned">Szakaszhoz még nincs rendelve</option>
            {Object.entries(data?.stages ?? {}).map(([id, value]) => (
              <option key={id} value={id}>
                {value.name} ({value.yearGroups.join(", ")}. évfolyam)
              </option>
            ))}
          </Select>
        </Field>
        <Field className="field">
          <span>Évfolyam (opcionális pontosítás)</span>
          <Select
            value={year}
            onChange={(e) =>
              change({
                year: e.target.value,
                stage:
                  stage ||
                  Object.entries(data?.stages ?? {}).find(([, s]) =>
                    s.yearGroups.includes(Number(e.target.value)),
                  )?.[0] ||
                  "",
              })
            }
          >
            <option value="">Minden évfolyam</option>
            {(stage && data?.stages[stage]
              ? data.stages[stage].yearGroups
              : Array.from({ length: 14 }, (_, y) => y)
            ).map((y) => (
              <option key={y} value={y}>
                {y}. évfolyam
              </option>
            ))}
          </Select>
        </Field>
      </div>
    );
  // These views render the filters under their own title (ViewHeader).
  const filtersInHeader = [
    ...workflowViews,
    ...learningViews,
    "map",
    "tasks",
  ].includes(view);
  const error =
    catalog.error ??
    map.error ??
    sourceDocument.error ??
    schema.error ??
    choices.error;
  const panelButton = (
    <button
      className="icon-button"
      aria-label={
        panel
          ? "Kapcsolati panel összecsukása"
          : "Kapcsolati panel megnyitása"
      }
      aria-expanded={panel}
      onClick={() => setPanel(!panel)}
    >
      <PanelRight size={20} />
    </button>
  );
  return (
    <ScopeFilters.Provider value={filtersInHeader ? scopeFilters : null}>
      <a className="skip-link" href="#workspace">
        Ugrás a tartalomhoz
      </a>
      <AppFrame
        layout="workspace"
        density="admin"
        className="curriculum-frame"
        primaryNavigation={null}
        context={
          <ContextSidebar layout="workspace">
            <a
              href={root?.dataset.brandEditorHome || "/home"}
              className="bps-logo"
              aria-label={`${brandName} kezdőlap`}
            >
              {brandName === "Budapest School" ? <>bps<span>.</span></> : brandName}
            </a>
            {root?.dataset.logoutUrl && (
              <form action={root.dataset.logoutUrl} method="post" onSubmit={(event) => {
                if (!canNavigate()) event.preventDefault();
              }}>
                <input type="hidden" name="csrfmiddlewaretoken" value={root.dataset.csrf} />
                <Button type="submit" variant="secondary" size="sm">Kilépés</Button>
              </form>
            )}
            <CommandSearch>
              {(close) => (
                <form
                  className="flex flex-col gap-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    const q = String(
                      new FormData(event.currentTarget).get("commandQuery") ??
                        "",
                    );
                    change({ view: "search", q });
                    close();
                  }}
                >
                  <Field>
                    Teljes szövegű keresés minden kurikulumban
                    <Input
                      name="commandQuery"
                      type="search"
                      autoFocus
                      defaultValue={query}
                      placeholder="Fogalom, tanulási eredmény, előfeltétel…"
                    />
                  </Field>
                  <p className="text-sm text-muted-foreground">
                    Az Enter megnyitja a teljes találati listát minden
                    kurikulumból.
                  </p>
                  <Button type="submit">Keresés minden kurikulumban</Button>
                </form>
              )}
            </CommandSearch>
            <Field className="field">
              <span>Kurikulum</span>
              <Select
                value={code}
                onChange={(e) => {
                  setCreating(null);
                  navigate(base(e.target.value, editing));
                }}
              >
                <option value="">Minden kurikulum</option>
                {catalog.data?.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            {code ? (
              <SectionMenu
                showEq={code === eqCurriculum}
                view={navView}
                open={(view) => change({ view })}
                under={
                  plan && {
                    page: "plan",
                    content: (
                      <CurriculumTree
                        code={code}
                        doc={plan}
                        slug={creating ? "" : (openSlug ?? "")}
                        onPick={() => setCreating(null)}
                        create={(topic) => {
                          if (!canNavigate()) return;
                          setNewType("strand");
                          setCreating(topic ? "topic" : "entity");
                        }}
                      />
                    ),
                  }
                }
              />
            ) : (
              <NavigationItem
                active={view === "glossary"}
                onClick={() => change({ view: "glossary" })}
              >
                {views.glossary}
              </NavigationItem>
            )}
            <nav aria-label="Egyéb" className="context-nav sidebar-extras">
              {editing && code === eqCurriculum && (
                <NavigationItem asChild>
                  <a
                    title="Érzelmi nevelés · olvasónézet"
                    href={eqReaderHref(true)}
                  >
                    <Eye size={18} aria-hidden />
                    Olvasónézet
                  </a>
                </NavigationItem>
              )}
              <NavigationItem asChild>
                <a
                  href={
                    window.location.pathname.replace(
                      /\/(browse|editor)\//,
                      editing ? "/browse/" : "/editor/",
                    ) +
                    window.location.search +
                    window.location.hash
                  }
                >
                  <Globe size={18} aria-hidden />
                  {editing ? "Nyilvános böngésző" : "Szerkesztő"}
                </a>
              </NavigationItem>
              <NavigationItem
                onClick={() =>
                  setMessage(
                    "A Tananyag (modulok) alatt a tanulási íveket és az évfolyamok moduljait, a Tanterv alatt a pilléreket, szakaszokat és célokat, az Eszközök alatt a rutinokat és a belső kézikönyveket szerkesztheted. Bárhonnan kereshetsz a ⌘K vagy a Ctrl+K billentyűkkel.",
                  )
                }
              >
                <CircleHelp size={18} aria-hidden />
                Segítség
              </NavigationItem>
            </nav>
            <p className="muted text-xs mt-8">
              {editing
                ? "A mentések piszkozatként rögzülnek. A közzététel külön művelet."
                : "Nyilvános kurikulumböngésző · a rögzített kapcsolatok bejárhatók."}
            </p>
            {!editing && allowed && (
              <a
                className="text-link text-sm"
                href={
                  window.location.pathname.replace("/browse/", "/editor/") +
                  window.location.search +
                  window.location.hash
                }
              >
                Megnyitás szerkesztésre
              </a>
            )}
          </ContextSidebar>
        }
        header={
          <>
            <span>
              {catalog.data?.find((c) => c.code === code)?.name ?? "Kurikulum"}{" "}
              <span className="muted">
                {code && section && " / " + section.label}
                {code &&
                  section?.label !== views[navView] &&
                  " / " + views[navView]}
                {kind &&
                  " / " +
                    ((openStrand &&
                      strandLevel(
                        openStrand,
                        data?.pillars.find((p) => p.id === slug)?.level,
                      )) ??
                      kinds[kind])}
              </span>
            </span>
            <PublishBarSlot />
            {panelButton}
          </>
        }
        mainId="workspace"
        inspector={
          panel &&
          data &&
          selected && (
            <Inspector
              key={selected?.reference ?? "none"}
              node={selected}
              data={data}
              document={sourceDocument.data}
              editing={editing}
              select={selectNode}
              saveGraph={saveGraph}
              saveOutcome={async (reference, text, kind) => {
                await write(code + "/outcomes/", "PUT", map.data!.revision, {
                  reference,
                  text,
                  kind,
                });
                await client.invalidateQueries({
                  queryKey: ["curriculum", code],
                });
              }}
              openOwner={openOwner}
              close={() => setPanel(false)}
            />
          )
        }
      >
        {/* On a phone the publish bar needs its place in the header. */}
        <div className="phone-panel-button">{panelButton}</div>
        {view === "search" && (
          <form
            className="global-search"
            onSubmit={(e) => {
              e.preventDefault();
              const value = new FormData(e.currentTarget).get("query");
              change({ view: "search", q: String(value ?? "") });
            }}
          >
            <Search size={18} />
            <Input
              key={query}
              name="query"
              type="search"
              aria-label="Teljes szövegű keresés minden kurikulumban"
              defaultValue={query}
              placeholder="Keresés a teljes kurikulumban…"
            />
            <Button variant={"ghost"} size={"sm"}>
              Keresés
            </Button>
          </form>
        )}
        {!filtersInHeader && scopeFilters}
        {code && publicationPage ? (
          <Publications key={code} code={code} />
        ) : error ? (
          <ErrorPanel error={error} />
        ) : isLoading({
            code,
            catalogPending: catalog.isPending,
            hasMap: !!data,
            needsDocument,
            hasDocument: !!sourceDocument.data,
          }) ? (
          <p role="status">Kurikulum betöltése…</p>
        ) : !code && view === "search" ? (
          <SearchResults
            code=""
            editing={editing}
            query={query}
            kindFilter=""
            pillar=""
            year=""
            all={true}
            catalog={catalog.data ?? []}
            catalogPending={catalog.isPending}
            create={() => setCreating("entity")}
          />
        ) : !code && view === "glossary" ? (
          <Suspense fallback={<p>Betöltés…</p>}>
            <Glossary />
          </Suspense>
        ) : !code ? (
          <CurriculumCatalog
            catalog={catalog.data ?? []}
            choose={(subject) => navigate(base(subject, editing))}
          />
        ) : data ? (
          <>
            {creating === "outcome" && editing && (
              <NewOutcome
                code={code}
                owner={
                  pillar
                    ? "strand/" + pillar
                    : readFilters(window.location.search).pillars.length === 1
                      ? "strand/" +
                        readFilters(window.location.search).pillars[0]
                      : ""
                }
                pillars={data.pillars}
                choices={choices.data?.data ?? []}
                revision={map.data!.revision}
                year={year}
                stageYears={
                  readFilters(window.location.search).stages.length === 1
                    ? data.stages[readFilters(window.location.search).stages[0]]
                        ?.yearGroups
                    : undefined
                }
                stageName={
                  data.stages[readFilters(window.location.search).stages[0]]
                    ?.name
                }
                done={(reference) => {
                  setCreating(null);
                  if (reference) {
                    setPanel(true);
                    navigate(url({}) + "#" + encodeURIComponent(reference));
                  }
                }}
              />
            )}
            {(creating === "entity" || creating === "topic") && editing && (
              <NewEntity
                key={creating}
                code={code}
                kind={
                  creating === "topic"
                    ? "strand"
                    : directoryViews[view] || ["tools", "plan"].includes(view)
                      ? newType
                      : view === "concepts"
                        ? "concept"
                        : "unit"
                }
                topic={creating === "topic"}
                chooseKind={!directoryViews[view]}
                initialParent={
                  data.pillars.find((p) => p.id === openSlug)?.level ===
                  "developmentArea"
                    ? "strand/" + openSlug
                    : undefined
                }
                choices={choices.data?.data ?? []}
                initialStrands={
                  directoryViews[view] &&
                  readFilters(search).pillars.length === 1
                    ? readFilters(search).pillars
                    : []
                }
                revision={map.data!.revision}
                onDone={() => setCreating(null)}
              />
            )}
            {!creating &&
              (openKind && openSlug ? (
                <>
                  {kind === "tool" && sourceDocument.data && (
                    <ToolPages
                      code={code}
                      doc={sourceDocument.data}
                      slug={slug}
                    />
                  )}
                  <Content
                    code={code}
                    kind={openKind}
                    slug={openSlug}
                    doc={sourceDocument.data}
                    editing={editing}
                    schema={schema.data?.data}
                    choices={choices.data?.data ?? []}
                    stages={Object.keys(data.stages)}
                    revision={map.data!.revision}
                    backLabel={
                      directoryViews[view]
                        ? "Vissza: " + directoryViews[view]
                        : view === "implementations"
                          ? "Vissza a modulokhoz és foglalkozásokhoz"
                          : view === "search"
                            ? "Vissza a találatokhoz"
                            : view === "concepts"
                              ? "Vissza a fogalmi hálóhoz"
                              : [
                                    ...workflowViews,
                                    "tasks",
                                    "tools",
                                    "plan",
                                  ].includes(view)
                                ? "Vissza: " + views[view]
                                : "Vissza a térképhez"
                    }
                    close={() => change({})}
                  />
                </>
              ) : view === "plan" && plan ? (
                <div className="flex flex-col items-start gap-4">
                  <p>Ebben a tantervben még nincs pillér.</p>
                  <Button
                    type="button"
                    onClick={() => {
                      setNewType("strand");
                      setCreating("entity");
                    }}
                  >
                    Új pillér
                  </Button>
                </div>
              ) : view === eqTableView ? (
                <EqModuleTable
                  doc={sourceDocument.data!}
                  fragment={location.fragment}
                />
              ) : view === "publication" ? (
                <PublicationQueue
                  key={code}
                  code={code}
                  doc={sourceDocument.data!}
                />
              ) : view === "tools" ? (
                <Tools
                  code={code}
                  doc={sourceDocument.data!}
                  create={() => {
                    setNewType("tool");
                    setCreating("entity");
                  }}
                />
              ) : directoryViews[view] ? (
                <Suspense fallback={<p role="status">A böngésző betöltése…</p>}>
                  <Directory
                    code={code}
                    view={view}
                    data={data}
                    doc={sourceDocument.data!}
                    search={window.location.search}
                    editing={editing}
                    selected={selected}
                    change={change}
                    select={selectNode}
                    open={openOwner}
                    create={(kind) => {
                      setNewType(kind);
                      setCreating(kind === "outcome" ? "outcome" : "entity");
                    }}
                  />
                </Suspense>
              ) : view === "glossary" ? (
                <Suspense
                  fallback={<p role="status">A fogalomtár betöltése…</p>}
                >
                  <Glossary />
                </Suspense>
              ) : view === "tasks" && editing ? (
                <Tasks
                  code={code}
                  pillar={pillar}
                  stage={stage}
                  year={year}
                  go={(view, changes) => change({ view, ...changes })}
                />
              ) : learningViews.includes(view) && sourceDocument.data ? (
                <LearningArc
                  data={data}
                  doc={sourceDocument.data}
                  pillar={pillar}
                  stage={stage}
                  year={year}
                  view={view}
                  selected={selected}
                  editing={editing}
                  select={selectNode}
                  go={(view, changes) => change({ view, ...changes })}
                  create={() => setCreating("entity")}
                />
              ) : workflowViews.includes(view) ? (
                <Suspense
                  fallback={<p role="status">A munkanézet betöltése…</p>}
                >
                  <Workflow
                    code={code}
                    editing={editing}
                    view={view}
                    pillar={pillar}
                    stage={stage}
                    year={year}
                    go={(view, changes) => change({ view, ...changes })}
                  />
                </Suspense>
              ) : view === "history" && editing ? (
                <History code={code} />
              ) : view === "metadata" && editing ? (
                <Metadata
                  code={code}
                  schema={schema.data?.data}
                  choices={choices.data?.data ?? []}
                  stages={Object.keys(data.stages)}
                />
              ) : view === "implementations" || view === "search" ? (
                <SearchResults
                  key={view + query + pillar + year}
                  code={code}
                  editing={editing}
                  query={query}
                  kindFilter={view === "implementations" ? "unit" : ""}
                  pillar={pillar}
                  year={year}
                  all={view === "search"}
                  catalog={catalog.data ?? []}
                  catalogPending={catalog.isPending}
                  create={() => setCreating("entity")}
                />
              ) : (
                <>
                  <LearningMap
                    data={data}
                    pillar={pillar}
                    stage={stage}
                    year={year}
                    view={view}
                    editing={editing}
                    create={() =>
                      setCreating(view === "concepts" ? "entity" : "outcome")
                    }
                    select={(node) => {
                      setPanel(true);
                      navigate(
                        url({}) + "#" + encodeURIComponent(node.reference),
                      );
                    }}
                  />
                  {editing && view === "map" && (
                    <Button
                      variant={"outline"}
                      size={"sm"}
                      className={"" + " mt-6"}
                      onClick={() => setCreating("entity")}
                    >
                      Fogalom vagy más tartalom létrehozása
                    </Button>
                  )}
                  {year && (
                    <button
                      className="text-link block mt-4"
                      onClick={() => change({ year: "" })}
                    >
                      Minden évfolyam mutatása ezen a területen
                    </button>
                  )}
                </>
              ))}
          </>
        ) : null}
        <p role="status" className="success">
          {message}
        </p>
      </AppFrame>
    </ScopeFilters.Provider>
  );
}

export function SearchResults({
  code,
  editing,
  query,
  kindFilter,
  pillar,
  year,
  all,
  catalog,
  catalogPending,
  create,
}: {
  code: string;
  editing: boolean;
  query: string;
  kindFilter: string;
  pillar: string;
  year: string;
  all: boolean;
  catalog: Summary[];
  catalogPending: boolean;
  create: () => void;
}) {
  const params = new URLSearchParams(window.location.search);
  const [page, setPage] = useState(
    Math.max(1, Number(params.get("page")) || 1),
  );
  const [type, setType] = useState(params.get("type") ?? kindFilter);
  const [scope, setScope] = useState(params.get("scope") ?? (all ? "*" : code));
  const allCurricula = all && scope === "*";
  const codes = allCurricula ? catalog.map((c) => c.code) : [scope];
  const result = useQuery({
    queryKey: [
      "curriculum",
      code,
      "search",
      editing,
      query,
      type,
      pillar,
      year,
      page,
      scope,
      allCurricula ? codes : [],
    ],
    // The all-curricula scope is defined by the catalog; an empty list before
    // it loads would cache "no results" and never refetch.
    enabled: !allCurricula || !catalogPending,
    queryFn: () =>
      Promise.all(
        codes.map(async (cur) => {
          const params = new URLSearchParams({
            q: query,
            kind: type,
            page: String(page),
          });
          if (scope !== "*" && pillar) params.set("pillar", pillar);
          if (year) params.set("year", year);
          const data = await read<any>(cur + "/entities/?" + params, editing);
          return { ...data, code: cur };
        }),
      ),
  });
  return (
    <>
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            {all ? "Teljes szövegű keresés" : "Tanítási megvalósítások"}
          </p>
          <h1>{all ? "Találatok" : "Modulok és foglalkozások"}</h1>
        </div>
        {editing && <Button onClick={create}>Tartalom létrehozása</Button>}
      </div>
      <div className="filter-row">
        <Field className="field">
          <span>Tartalomtípus</span>
          <Select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Minden típus</option>
            {Object.entries(kinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        {all && (
          <Field className="field">
            <span>Keresés helye</span>
            <Select
              value={scope}
              onChange={(e) => {
                setScope(e.target.value);
                setPage(1);
              }}
            >
              <option value="*">Minden kurikulum</option>
              {catalog.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      <ErrorPanel error={result.error ?? undefined} />
      {result.isPending ? (
        <p>Találatok betöltése…</p>
      ) : (
        <>
          {result.data?.map((group) => (
            <section key={group.code}>
              <h2>
                {catalog.find((c) => c.code === group.code)?.name}{" "}
                <span className="muted text-sm">· {group.count} találat</span>
              </h2>
              {group.results.map((entry: any) => (
                <a
                  className="search-result"
                  href={contentHref(
                    base(group.code, editing),
                    entry.reference,
                    window.location.search,
                    { type, scope, page },
                  )}
                  key={entry.reference}
                >
                  <span className="eyebrow">
                    {kinds[entry.type] ?? "Kurikulum"}
                  </span>
                  <h3>{entry.name}</h3>
                  <p className="muted">{entry.snippet}</p>
                  <small>{entry.field}</small>
                </a>
              ))}
            </section>
          ))}
          <div className="pagination">
            <Button
              variant={"outline"}
              size={"sm"}
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
            >
              Előző
            </Button>
            <span>{page}. oldal</span>
            <Button
              variant={"outline"}
              size={"sm"}
              disabled={!result.data?.some((g) => g.count > page * g.page_size)}
              onClick={() => setPage(page + 1)}
            >
              Következő
            </Button>
          </div>
        </>
      )}
    </>
  );
}
function Tasks({
  code,
  pillar,
  stage,
  year,
  go,
}: {
  code: string;
  pillar: string;
  stage: string;
  year: string;
  go: (view: string, changes?: Record<string, string>) => void;
}) {
  const [mine, setMine] = useState(false);
  const data = useQuery({
    queryKey: ["curriculum", code, "tasks", mine],
    queryFn: () =>
      read<Envelope<any>>(code + "/tasks/" + (mine ? "?mine=1" : ""), true),
  });
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  async function decision(d: any, answer: any) {
    try {
      await write(code + "/decisions/", "POST", data.data!.revision, {
        key: d.key,
        question: d.question,
        answer,
      });
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      setMessage("A döntést rögzítettük.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <>
      <ViewHeader title="Teendők és döntések" />
      <Field className="check">
        <Input
          type="checkbox"
          checked={mine}
          onChange={(e) => setMine(e.target.checked)}
        />
        Csak a hozzám rendelt teendők
      </Field>
      <p className="muted mb-6">
        A hiány akkor lesz kész, ha pótoltuk. Az átnézést és a döntést külön
        rögzítjük.
      </p>
      <ErrorPanel error={data.error ?? undefined} />
      {data.data && (
        <Suspense fallback={<p>Teendők betöltése…</p>}>
          <GroupedTasks
            code={code}
            tasks={data.data.data.tasks}
            pillar={pillar}
            stage={stage}
            year={year}
            go={go}
          />
        </Suspense>
      )}
      <h2>Döntések a kurikulumról</h2>
      {data.data?.data.decisions.map((d: any) => (
        <section className="section" key={d.key}>
          <h2>{d.question}</h2>
          <p>{d.answer === null ? "Még nincs döntés." : String(d.answer)}</p>
          {d.key === "c4" ? (
            <div className="actions">
              <Button
                variant={"outline"}
                size={"sm"}
                onClick={() => void decision(d, "ok")}
              >
                Archív marad
              </Button>
              <Button
                variant={"outline"}
                size={"sm"}
                onClick={() => void decision(d, "back")}
              >
                Visszaállítás szükséges
              </Button>
            </div>
          ) : null}
        </section>
      ))}
      <section className="section">
        <h2>Szakaszvégi célok</h2>
        <p>Mely pedagógiai szakaszok végére kérünk strukturált eredményeket?</p>
        <div className="actions">
          <Button
            variant={"outline"}
            size={"sm"}
            onClick={() =>
              void decision(
                {
                  key: "a7",
                  question: "Kellenek célok minden pedagógiai szakasz végére?",
                },
                "all",
              )
            }
          >
            Minden szakaszra
          </Button>
          <Button
            variant={"outline"}
            size={"sm"}
            onClick={() =>
              void decision(
                {
                  key: "a7",
                  question: "Kellenek célok minden pedagógiai szakasz végére?",
                },
                "48",
              )
            }
          >
            A 4. és 8. év végére
          </Button>
        </div>
      </section>
      <p role="status">{message}</p>
    </>
  );
}
function History({ code }: { code: string }) {
  const data = useQuery({
    queryKey: ["curriculum", code, "history"],
    queryFn: () => read<Envelope<any[]>>(code + "/history/", true),
  });
  const [message, setMessage] = useState("");
  const client = useQueryClient();
  async function restore(revision: number, type: string) {
    if (
      !window.confirm(
        "A kiválasztott elem korábbi állapotát új mentéssel visszaállítod? A kapcsolatok érvényességét újra ellenőrizzük.",
      )
    )
      return;
    try {
      await write(
        code + "/restore/" + revision + "/",
        "POST",
        data.data!.revision,
        { object_type: type },
      );
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      setMessage("A korábbi állapotot új változatként elmentettük.");
    } catch (e) {
      setMessage((e as Error).message);
    }
  }
  return (
    <>
      <h1>Változástörténet</h1>
      <ErrorPanel error={data.error ?? undefined} />
      {data.data?.data.map((change) => (
        <details key={change.revision} className="editor-group">
          <summary>
            {change.revision}. változat · {change.author} ·{" "}
            {new Date(change.created_at).toLocaleString("hu-HU")}
          </summary>
          <p>{change.message}</p>
          {change.changes.map((c: any) => (
            <section key={c.object_type} className="section">
              <h3>{c.after?.name ?? c.before?.name ?? c.object_type}</h3>
              <div className="comparison">
                <div>
                  <h4>Előtte</h4>
                  <pre>{JSON.stringify(c.before, null, 2)}</pre>
                </div>
                <div>
                  <h4>Utána</h4>
                  <pre>{JSON.stringify(c.after, null, 2)}</pre>
                </div>
              </div>
              {c.after &&
                [
                  "strand",
                  "programme",
                  "unit",
                  "lesson",
                  "concept",
                  "tool",
                  "activity",
                  "thread",
                ].some((k) => c.object_type.startsWith(k + "/")) && (
                  <Button
                    variant={"outline"}
                    size={"sm"}
                    onClick={() => void restore(change.revision, c.object_type)}
                  >
                    Ezt az állapotot állítom vissza
                  </Button>
                )}
            </section>
          ))}
        </details>
      ))}
      <p role="status">{message}</p>
    </>
  );
}
function Metadata(props: {
  code: string;
  schema: any;
  choices: Choice[];
  stages: string[];
}) {
  const { code } = props;
  // A publication or a discarded draft starts a new form; a save does not.
  const [version, setVersion] = useState(0);
  const query = useQuery({
    queryKey: ["curriculum", code, "metadata"],
    queryFn: () => read<Envelope<any>>(code + "/metadata/", true),
  });
  if (query.isPending) return <p>Beállítások betöltése…</p>;
  if (!query.data) return <ErrorPanel error={query.error} />;
  return (
    <MetadataForm
      key={version}
      {...props}
      data={query.data}
      reload={async () => {
        await query.refetch();
        setVersion((old) => old + 1);
      }}
    />
  );
}
type Settings = { curriculum: any; vocabularies: any };
const settingsItems = [
  { reference: "curriculum", name: "Kurikulum és kapcsolatok" },
  { reference: "vocabularies", name: "Szótárak" },
];
function MetadataForm({
  code,
  data,
  schema,
  choices,
  stages,
  reload,
}: {
  code: string;
  data: Envelope<any>;
  schema: any;
  choices: Choice[];
  stages: string[];
  reload: () => Promise<void>;
}) {
  const client = useQueryClient();
  const states = useRevisionStates(code);
  const [draft, setDraft] = useState<Settings>({
    curriculum: data.data.curriculum,
    vocabularies: data.data.vocabularies,
  });
  const [error, setError] = useState<Error>();
  const [dialog, setDialog] = useState<"publish" | "discard">();
  const [conflict, setConflict] = useState<{ fields: string[]; theirs: Settings }>();
  const latest = useRef(draft);
  useEffect(() => {
    latest.current = draft;
  });
  const server = useRef({ value: draft, revision: data.revision });
  const { status, savedAt, dirty, flush, markSaved } = useAutosave({
    value: draft,
    save,
    savedAt: lastSaved(
      states.data?.data,
      settingsItems.map((item) => item.reference),
    ),
    isConflict: isSaveConflict,
    // The whole curriculum is checked at every save of the settings.
    delay: 4000,
  });
  const leaving = useDirty(dirty);
  const refreshLater = useSavedRefresh(code);
  async function save(value: Settings) {
    if (JSON.stringify(value) === JSON.stringify(server.current.value)) return;
    try {
      for (let attempt = 1; ; attempt++) {
        try {
          const result = await write(
            code + "/metadata/",
            "PUT",
            server.current.revision,
            value,
          );
          server.current = { value, revision: result.revision };
          break;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 409) || attempt === 4)
            throw e;
        }
        // Any save in the curriculum gives a new revision; usually nothing changed here.
        const next = await read<Envelope<Settings>>(code + "/metadata/", true);
        const saved = {
          curriculum: next.data.curriculum,
          vocabularies: next.data.vocabularies,
        };
        const from = server.current.value;
        const merge = (local: Settings) => ({
          curriculum: mergeFields(
            from.curriculum,
            local.curriculum,
            saved.curriculum,
          ),
          vocabularies: mergeFields(
            from.vocabularies,
            local.vocabularies,
            saved.vocabularies,
          ),
        });
        const results = (merged: ReturnType<typeof merge>) => ({
          curriculum: merged.curriculum.result,
          vocabularies: merged.vocabularies.result,
        });
        const merged = merge(latest.current);
        const fields = [
          ...merged.curriculum.conflicts,
          ...merged.vocabularies.conflicts,
        ];
        server.current = { value: saved, revision: next.revision };
        value = results(merged);
        setDraft((local) => results(merge(local)));
        if (fields.length) {
          const theirs = structuredClone(value);
          for (const part of ["curriculum", "vocabularies"] as const)
            for (const key of merged[part].conflicts)
              if (key in saved[part]) theirs[part][key] = saved[part][key];
              else delete theirs[part][key];
          setConflict({ fields, theirs });
          throw new SaveConflict();
        }
      }
    } catch (e) {
      if (!isSaveConflict(e)) setError(e as Error);
      throw e;
    }
    setError(undefined);
    client.setQueryData<Envelope<any>>(
      ["curriculum", code, "metadata"],
      (old) =>
        old && {
          ...old,
          revision: server.current.revision,
          data: { ...old.data, ...value },
        },
    );
    refreshLater();
  }
  function decide(value?: Settings) {
    if (value) setDraft(value);
    setConflict(undefined);
    markSaved(server.current.value);
  }
  async function openDialog(next: "publish" | "discard") {
    if (!(await flush()) && next !== "discard") return;
    await states.refetch();
    setDialog(next);
  }
  const changed = changedReferences(states.data?.data, settingsItems);
  const done = async () => {
    markSaved(latest.current);
    await reload();
    void client.invalidateQueries({ queryKey: ["curriculum", code] });
  };
  const curriculumState = states.data?.data.curriculum;
  return (
    <>
      <PublishBar
        label="Beállítások mentése"
        savedAt={savedAt}
        state={
          status !== "saved"
            ? status
            : changed.length || !states.data
              ? "draft"
              : "published"
        }
        hasPublished={states.data && true}
        message={
          conflict ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto">
                Ugyanazt más is módosította:{" "}
                {conflict.fields
                  .map((key) => fieldLabel(key, {}))
                  .join(", ")}
                . Melyik maradjon?
              </span>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => decide()}
              >
                Az enyém
              </Button>
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() => decide(conflict.theirs)}
              >
                A közben mentett
              </Button>
            </div>
          ) : error ? (
            `A mentést nem sikerült visszaigazolni: ${error.message} A módosításaid megmaradtak, újra próbáljuk.`
          ) : undefined
        }
        onPublish={() => void openDialog("publish")}
        onPreview={async () => {
          if (!(await flush())) return;
          leaving();
          window.location.assign(base(code, false) + "?scope=preview");
        }}
        onDiscard={
          changed.length ? () => void openDialog("discard") : undefined
        }
      />
      <AdminFormPage
        wide
        header={
          <AdminPageHeader
            title="Kurikulum beállításai"
            status={
              curriculumState && (
                <PublicationBadge
                  state={{
                    ...curriculumState,
                    has_unpublished_changes: changed.length > 0,
                  }}
                />
              )
            }
          />
        }
      >
        <div inert={dialog !== undefined}>
      <SchemaField
        label="Kurikulum"
        schema={{ $ref: "#/$defs/Curriculum" }}
        defs={schema?.$defs ?? {}}
        value={draft.curriculum}
        choices={choices}
        outcomeIds={[
          ...(data.data.outcomeIds ?? []),
          ...ownedOutcomes(draft.curriculum).map((outcome) => outcome.id),
        ]}
        stages={stages}
        onChange={(v) => setDraft((old) => ({ ...old, curriculum: v }))}
      />
      <SchemaField
        label="Szótárak és pedagógiai szakaszok"
        schema={{ $ref: "#/$defs/Vocabularies" }}
        defs={schema?.$defs ?? {}}
        value={draft.vocabularies}
        choices={choices}
        stages={stages}
        onChange={(v) => setDraft((old) => ({ ...old, vocabularies: v }))}
      />
          <ErrorPanel error={error} />
        </div>
      </AdminFormPage>
      {dialog === "publish" && (
        <PublishDialog
          code={code}
          initial={changed}
          candidates={settingsItems}
          close={() => setDialog(undefined)}
          done={done}
        />
      )}
      {dialog === "discard" && (
        <WithdrawDialog
          code={code}
          action="discard"
          items={settingsItems.filter((item) =>
            changed.includes(item.reference),
          )}
          close={() => setDialog(undefined)}
          done={done}
        />
      )}
    </>
  );
}
