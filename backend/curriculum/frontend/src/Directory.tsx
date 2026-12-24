import { lazy, Suspense, useMemo, useRef, useState } from "react";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  PageHeader,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@bps/ui/react";
import Markdown from "./ScopedMarkdown";
import { type MapData, type Node, outcomeKinds } from "./model";
import type { Document } from "./workflow-model";
import { orderedStages } from "./learning-structure";
import {
  directoryEntries,
  directoryViews,
  filterEntries,
  fold,
  readFilters,
  threadHighlights,
  type Entry,
  type Filters,
} from "./directory-model";
import { ModuleSequence } from "./ModuleSequence";
const StageDescription = lazy(() =>
  import("./WorkflowViews").then((m) => ({ default: m.StageDescription })),
);
type Props = {
  data: MapData;
  doc: Document;
  code: string;
  view: string;
  search: string;
  editing: boolean;
  selected?: Node;
  describeOutcome?: (node: Node) => string;
  change: (changes: Record<string, string>) => void;
  select: (node: Node) => void;
  open: (reference: string) => void;
  create: (kind: string) => void;
};
const keys = {
  pillars: "dp",
  stages: "ds",
  kinds: "dk",
  concepts: "dc",
} as const;
type FilterKey = keyof typeof keys;
const names: Record<FilterKey, string> = {
  pillars: "Pillér",
  stages: "Szakasz",
  kinds: "Eredményfajta",
  concepts: "Kapcsolódó fogalom",
};
const pageSize = 30;

export function Directory(props: Props) {
  const { data, doc, view, change, select, editing, open } = props;
  const moduleView = view === "browse-overview" || view === "module-directory";
  const filters = readFilters(props.search);
  const entries = useMemo(() => directoryEntries(data, doc), [data, doc]);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterField, setFilterField] = useState<FilterKey>("pillars");
  const [optionQuery, setOptionQuery] = useState("");
  const filterTrigger = useRef<HTMLButtonElement>(null);
  const p = new URLSearchParams(props.search);
  const arc = view === "goal-directory" && p.get("dmode") === "arc";
  const stageFocus = p.get("dfocus") || filters.stages[0] || "";
  const selectedStage = p.get("dselected")?.replace(/^stage\//, "");
  const options: Record<FilterKey, [string, string][]> = {
    pillars: data.pillars.map((p) => [p.id, p.name]),
    stages: [
      ...orderedStages(data).map(([id, s]): [string, string] => [
        id,
        `${s.name} (${s.yearGroups.join("–")}. évfolyam)`,
      ]),
      ["unassigned", "Szakaszhoz még nincs rendelve"],
    ],
    kinds: Object.entries(outcomeKinds),
    concepts: entries.concepts.map((e) => [e.id, e.name]),
  };
  const update = (patch: Record<string, string>) =>
    change({ dpage: "", dselected: "", ...patch });
  const toggle = (key: FilterKey, value: string) =>
    update({
      [keys[key]]: (filters[key].includes(value)
        ? filters[key].filter((v) => v !== value)
        : [...filters[key], value]
      ).join(","),
      ...(key === "pillars"
        ? { pillar: "" }
        : key === "stages"
          ? { stage: "", year: "" }
          : {}),
    });
  const name = (key: FilterKey, value: string) =>
    options[key].find(([id]) => id === value)?.[1] ?? value;
  const scope: Filters = {
    ...filters,
    kinds: view === "goal-directory" ? filters.kinds : [],
    stages: arc ? [] : filters.stages,
  };
  const keyByView: Record<string, keyof typeof entries> = {
    pillars: "pillars",
    "stage-directory": "stages",
    "concept-directory": "concepts",
    "module-directory": "modules",
  };
  const key = moduleView ? "modules" : (keyByView[view] ?? "goals");
  const rows = filterEntries(entries[key], data, scope);
  const page = Math.min(
    filters.page,
    Math.max(1, Math.ceil(rows.length / pageSize)),
  );
  const selectEntry = (entry: Entry) =>
    entry.node
      ? select(entry.node)
      : entry.id.startsWith("stage/")
        ? update({ dselected: entry.id })
        : open(entry.id);
  const meta = (entry: Entry) =>
    [
      entry.kind && outcomeKinds[entry.kind],
      ...entry.pillars.map(
        (id) => data.pillars.find((p) => p.id === id)?.name ?? id,
      ),
      ...entry.stages.map((id) => data.stages[id]?.name ?? id),
      entry.entity?.type === "strand" &&
        data.pillars
          .filter((p) => p.children.includes(entry.entity!.id))
          .map((p) => "Szülőpillér: " + p.name)
          .join(", "),
    ]
      .filter(Boolean)
      .join(" · ");
  const row = (entry: Entry, highlight?: Set<string>) => (
    <Button
      type="button"
      key={entry.id}
      variant="ghost"
      className={`directory-row ${highlight?.has(entry.node?.owner ?? entry.id) ? "directory-highlight" : ""}`}
      aria-pressed={props.selected?.reference === entry.id}
      onClick={() => selectEntry(entry)}
    >
      <span>
        <strong>{entry.name}</strong>
        {entry.node?.type === "outcome" && props.describeOutcome && (
          <small>{props.describeOutcome(entry.node)}</small>
        )}
        <small>{meta(entry) || "Besorolás még nincs rögzítve"}</small>
        {entry.node?.type === "outcome" && <small>{entry.stageSource}</small>}
        {entry.entity?.status === "archived" && <Badge>Archív</Badge>}
      </span>
    </Button>
  );
  const stages = orderedStages(data);
  const focusIndex = stages.findIndex(([id]) => id === stageFocus);
  const start = Math.max(0, Math.min(stages.length - 3, focusIndex - 1));
  const visibleStages =
    focusIndex < 0 ? stages : stages.slice(start, start + 3);
  const thread = filters.thread
    ? threadHighlights(doc, filters.thread)
    : undefined;
  const stageInfo = selectedStage && doc.vocabularies.stages?.[selectedStage];
  const createKind =
    view === "pillars"
      ? "strand"
      : view === "concept-directory"
        ? "concept"
        : moduleView
          ? "unit"
          : "outcome";
  return (
    <div className="directory">
      <PageHeader
        title={
          moduleView
            ? `${doc.curriculum.name || "Kurikulum"} · ${editing ? "Modulok" : "Modulvázak"}`
            : directoryViews[view]
        }
        subtitle={
          moduleView
            ? "Válassz évfolyamot, és nyisd meg a modulvázakat. Pillérrel szűkíthetsz, vagy kiemelhetsz egy tanulási szálat."
            : "A kurikulum elemei listában. A szűrők kombinálhatók, és egy elem megnyitása után a lista ugyanígy marad."
        }
        actions={
          editing && (
            <Button
              type="button"
              onClick={() =>
                view === "stage-directory"
                  ? change({ view: "metadata" })
                  : props.create(createKind)
              }
            >
              {view === "stage-directory"
                ? "Szakaszok szerkesztése / új szakasz"
                : {
                    strand: "Új pillér",
                    concept: "Új fogalom",
                    unit: "Új modul",
                    outcome: "Új cél",
                  }[createKind]}
            </Button>
          )
        }
      />
      <div className="directory-search">
        <Field>
          <span>Keresés a listában</span>
          <Input
            type="search"
            value={filters.query}
            placeholder="Név, célmondat vagy leírás…"
            onChange={(e) => update({ dq: e.target.value })}
          />
        </Field>
        <Button
          type="button"
          variant="outline"
          onClick={() => setFilterOpen(true)}
          ref={filterTrigger}
        >
          + Szűrő
        </Button>
      </div>
      <div className="directory-filters" aria-label="Aktív szűrők">
        {(Object.keys(keys) as FilterKey[]).flatMap((key) =>
          filters[key].map((value) => (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              key={key + value}
              onClick={() => toggle(key, value)}
              aria-label={`${names[key]} szűrő eltávolítása: ${name(key, value)}`}
            >
              {names[key]}: {name(key, value)}
              {key === "kinds" && view !== "goal-directory"
                ? " (itt inaktív)"
                : key === "stages" && arc
                  ? " (az ív fókusza)"
                  : ""}{" "}
              ×
            </Button>
          )),
        )}
        {filters.pillars.length > 0 && (
          <Field className="flex items-center gap-2">
            <Checkbox
              checked={filters.children}
              onCheckedChange={(v) => update({ dchildren: v ? "" : "0" })}
            />
            Ide tartozó pillérek is
          </Field>
        )}
        {(filters.pillars.length +
          filters.stages.length +
          filters.kinds.length +
          filters.concepts.length >
          0 ||
          filters.query) && (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() =>
              update({
                dp: "",
                ds: "",
                dk: "",
                dc: "",
                dq: "",
                pillar: "",
                stage: "",
                year: "",
              })
            }
          >
            Feltételek törlése
          </Button>
        )}
      </div>
      {props.selected &&
        !rows.some((r) => r.id === props.selected!.reference) &&
        view !== "browse-overview" && (
          <p role="status" className="notice">
            A megnyitott elem a jelenlegi lista feltételein kívül van:{" "}
            {props.selected.name}. A kapcsolati panelen továbbra is elérhető. A
            szűrés megmaradt.
          </p>
        )}
      <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
        <SheetContent
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            filterTrigger.current?.focus();
          }}
        >
          <SheetHeader>
            <SheetTitle>Szűrő hozzáadása</SheetTitle>
            <SheetDescription>
              Külön mezők között ÉS, egy mező több értéke között VAGY. A címkék
              keresési feltételek.
            </SheetDescription>
          </SheetHeader>
          <SheetBody>
            <div className="directory-filters">
              {(Object.keys(keys) as FilterKey[]).map((key) => (
                <Button
                  type="button"
                  key={key}
                  variant={filterField === key ? "default" : "outline"}
                  onClick={() => {
                    setFilterField(key);
                    setOptionQuery("");
                  }}
                >
                  {names[key]}
                </Button>
              ))}
            </div>
            <Field>
              <span>Érték keresése</span>
              <Input
                value={optionQuery}
                onChange={(e) => setOptionQuery(e.target.value)}
                type="search"
              />
            </Field>
            {options[filterField]
              .filter(([, label]) => fold(label).includes(fold(optionQuery)))
              .map(([id, label]) => (
                <Button
                  type="button"
                  variant="ghost"
                  className="directory-option"
                  aria-pressed={filters[filterField].includes(id)}
                  key={id}
                  onClick={() => toggle(filterField, id)}
                >
                  {label}
                  {filters[filterField].includes(id) ? " ✓" : ""}
                </Button>
              ))}
          </SheetBody>
        </SheetContent>
      </Sheet>
      {moduleView ? (
        <ModuleSequence
          doc={doc}
          data={data}
          entries={rows}
          search={props.search}
          change={update}
          open={open}
        />
      ) : (
        <>
          {view === "goal-directory" && (
            <div className="directory-filters" aria-label="Célok megjelenítése">
              <Button
                type="button"
                variant={!arc ? "default" : "outline"}
                aria-pressed={!arc}
                onClick={() => update({ dmode: "" })}
              >
                Névjegyzék
              </Button>
              <Button
                type="button"
                variant={arc ? "default" : "outline"}
                aria-pressed={arc}
                onClick={() => update({ dmode: "arc" })}
              >
                Tanulási ív
              </Button>
            </div>
          )}
          {arc ? (
            <>
              <div
                className="directory-filters"
                aria-label="Az ív szakaszfókusza"
              >
                <Button
                  type="button"
                  variant={!stageFocus ? "default" : "outline"}
                  onClick={() => update({ dfocus: "", ds: "", stage: "" })}
                >
                  Minden szakasz
                </Button>
                {stages.map(([id, s]) => (
                  <Button
                    key={id}
                    type="button"
                    aria-pressed={stageFocus === id}
                    variant={stageFocus === id ? "default" : "outline"}
                    onClick={() => update({ dfocus: id })}
                  >
                    {s.yearGroups.join("–")}.
                  </Button>
                ))}
              </div>
              <details className="section">
                <summary>Tanulási szál kiemelése</summary>
                <div className="directory-filters">
                  <Button
                    type="button"
                    variant={!filters.thread ? "default" : "outline"}
                    onClick={() => update({ dthread: "" })}
                  >
                    Nincs kiemelés
                  </Button>
                  {doc.entities
                    .filter((e) => e.type === "thread")
                    .map((e) => (
                      <Button
                        type="button"
                        key={e.id}
                        variant={
                          filters.thread === e.id ? "default" : "outline"
                        }
                        onClick={() => update({ dthread: e.id })}
                      >
                        {e.name}
                      </Button>
                    ))}
                </div>
                <p className="muted">
                  Csak a tartalmak rögzített szálhivatkozásait emeljük ki. A
                  többi cél megmarad; ez nem előfeltétel. Ha nincs
                  szálhivatkozás, nincs kiemelés.
                </p>
              </details>
              <div className="directory-arc">
                {visibleStages.map(([id, s]) => {
                  const goals = filterEntries(entries.goals, data, {
                    ...scope,
                    stages: [id],
                  });
                  return (
                    <StageColumn
                      key={id}
                      title={`${s.name} (${s.yearGroups.join("–")}.)`}
                      goals={goals}
                      render={(entry) => row(entry, thread)}
                    />
                  );
                })}
              </div>
              <details className="section">
                <summary>
                  Szakaszhoz még nincs rendelve (
                  {
                    filterEntries(entries.goals, data, {
                      ...scope,
                      stages: ["unassigned"],
                    }).length
                  }
                  )
                </summary>
                {filterEntries(entries.goals, data, {
                  ...scope,
                  stages: ["unassigned"],
                }).map((entry) => row(entry, thread))}
              </details>
            </>
          ) : (
            <>
              <p role="status" className="muted">
                {rows.length} találat · betűrendben · {page}. oldal
              </p>
              {rows
                .slice((page - 1) * pageSize, page * pageSize)
                .map((entry) => row(entry))}
              {!rows.length && (
                <p className="empty">
                  Nincs találat ezekkel a feltételekkel. Távolíts el egy szűrőt
                  vagy módosítsd a keresést.
                </p>
              )}
              <div className="actions mt-4">
                <Button
                  type="button"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => change({ dpage: String(page - 1) })}
                >
                  Előző oldal
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={page * pageSize >= rows.length}
                  onClick={() => change({ dpage: String(page + 1) })}
                >
                  Következő oldal
                </Button>
              </div>
            </>
          )}
          {view === "concept-directory" && (
            <p className="muted mt-4">
              A fogalom szakasza saját bevezetési adatból vagy rögzített
              cél-/tartalmi használatból látszik; nem automatikusan létrehozott
              tanulási elhelyezés.
            </p>
          )}
          {view === "module-directory" && (
            <p className="muted mt-4">
              A modul BPS-es tanulási–tanítási egység. Itt a megosztható
              modultervek találhatók. A konkrét modul indítása a MyBPS-ben
              későbbi integráció.
            </p>
          )}
        </>
      )}
      {view === "stage-directory" && stageInfo && (
        <Card className="mt-6">
          <h2>{stageInfo.name}</h2>
          <Markdown>
            {stageInfo.summary || "A szakaszleírás még nincs rögzítve."}
          </Markdown>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              update({ view: "goal-directory", ds: selectedStage, stage: "" })
            }
          >
            A szakasz céljai
          </Button>
          {editing && (
            <Suspense fallback={<p>Betöltés…</p>}>
              <StageDescription
                key={selectedStage}
                code={props.code}
                stage={selectedStage}
              />
            </Suspense>
          )}
        </Card>
      )}
      <details className="origin-legend">
        <summary>Honnan származnak a besorolások és kapcsolatok?</summary>
        <p>
          Az eredmények saját szakaszcélja vagy explicit elhelyezése elsőbbséget
          kap; ennek hiányában a meglévő évfolyam/programme alapján
          csoportosítunk, külön felirattal. Fogalom és közös szál nem bizonyít
          előfeltételt. A részletezőben megmaradnak az eredetjelölések.
        </p>
      </details>
    </div>
  );
}
function StageColumn({
  title,
  goals,
  render,
}: {
  title: string;
  goals: Entry[];
  render: (entry: Entry) => React.ReactNode;
}) {
  const [limit, setLimit] = useState(12);
  return (
    <section className="directory-stage">
      <h3>{title}</h3>
      <p className="muted">{goals.length} rögzített eredmény</p>
      {goals.slice(0, limit).map(render)}
      {goals.length > limit && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setLimit(limit + 20)}
        >
          További célok
        </Button>
      )}
      {!goals.length && (
        <p className="muted">
          A jelenlegi feltételekkel nincs ide sorolt cél. Nem generáltunk
          pótlást.
        </p>
      )}
    </section>
  );
}
