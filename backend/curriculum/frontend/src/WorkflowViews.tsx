import { useState } from "react";
import type { Outcome } from "./stage-goals";
import { ChapterEditor } from "./ChapterEditor";
import { ChapterField, ChapterTitle } from "./OutcomeChapter";
import { ViewHeader } from "./ViewHeader";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Field,
  Input,
  Progress,
  Select,
  Textarea,
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableScrollArea,
} from "@bps/ui/react";
import { type Envelope, read, write } from "./api";
import { Provenance } from "./OriginLabels";
import { ErrorPanel, useDirty } from "./Content";
import { base, navigate } from "./router";
import { contentHref } from "./model";
import {
  newGoalId,
  replaceGoals,
  coverage,
  descendants,
  goalsOf,
  groupedTasks,
  moduleStats,
  scopedUnits,
  supportIndex,
  taskLabels,
  yearsOf,
  type Document,
  type Entity,
} from "./workflow-model";

type Go = (view: string, changes?: Record<string, string>) => void;
type Props = {
  code: string;
  editing: boolean;
  view: string;
  pillar: string;
  stage: string;
  year: string;
  go: Go;
};
export function useWorkflowDocument(code: string, editing: boolean) {
  return useQuery({
    queryKey: ["curriculum", code, "workflow-document", editing],
    queryFn: () => read<Document>(code + "/export/json/", editing),
  });
}
function openContent(
  code: string,
  editing: boolean,
  ref: string,
  view?: string,
) {
  const params = new URLSearchParams(window.location.search);
  if (view) params.set("view", view);
  navigate(contentHref(base(code, editing), ref, params.toString()));
}
export function Workflow(props: Props) {
  const query = useWorkflowDocument(props.code, props.editing);
  if (query.error) return <ErrorPanel error={query.error} />;
  if (!query.data)
    return <p role="status">A kurikulum áttekintésének betöltése…</p>;
  const doc = query.data;
  if (props.view === "mapping") return <Mapping {...props} doc={doc} />;
  if (props.view === "programmes" || props.view === "timeline")
    return <Programmes {...props} doc={doc} />;
  if (props.view === "goals") return <Goals {...props} doc={doc} />;
  if (props.view === "stages") return <Stages {...props} doc={doc} />;
  return <Overview {...props} doc={doc} />;
}
function Overview({
  doc,
  editing,
  pillar,
  stage,
  year,
  go,
}: Props & { doc: Document }) {
  const units = scopedUnits(doc, pillar, stage, year);
  const pillars = doc.entities.filter(
    (e) =>
      e.type === "strand" && (!pillar || descendants(doc, pillar).has(e.id)),
  );
  const goals = pillars.flatMap(goalsOf),
    supporters = supportIndex(doc);
  const slots = units.reduce((n, u) => n + moduleStats(u, doc).missing, 0);
  const linked = units.filter(
    (u) =>
      moduleStats(u, doc).goals &&
      moduleStats(u, doc).linked === moduleStats(u, doc).goals,
  ).length;
  return (
    <div className="workflow-stack">
      <ViewHeader
        title="A kurikulum áttekintése"
        subtitle="Mit tanulunk, mikorra és hogyan? A hiányokból közvetlenül a következő szerkesztési feladathoz juthatsz."
      />
      <div className="workflow-summary">
        <Card>
          <strong>{goals.length} pillér- és szakaszcél</strong>
          <p>
            {goals.filter((g) => supporters.has(g.reference)).length} célhoz
            kapcsolódik modul.
          </p>
          <Button variant="outline" onClick={() => go("goals")}>
            Nézd át a célokat
          </Button>
        </Card>
        <Card>
          <strong>
            {linked} / {units.length} modul összerendelve
          </strong>
          <p>Minden modulcélhoz legalább egy cél kapcsolódik.</p>
          <Button variant="outline" onClick={() => go("mapping")}>
            Rendeld össze a célokat
          </Button>
        </Card>
        <Card>
          <strong>{slots} üres foglalkozáshely</strong>
          <p>A tanulási ívben látszik, melyik modulban kell tovább dolgozni.</p>
          <Button variant="outline" onClick={() => go("programmes")}>
            Nézd meg a tanulási ívet
          </Button>
        </Card>
      </div>
      <h2>Célok lefedettsége pillérenként és szakaszonként</h2>
      <p className="muted">
        A cella azt mutatja, hány célt szolgál legalább egy modul. A modul
        évfolyama önmagában nem jelent célhoz kapcsolást.
      </p>
      <TableScrollArea label="Pillér és szakasz szerinti céllefedettség">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Pillér</TableHead>
              <TableHead>Átfogó célok</TableHead>
              {Object.entries(doc.vocabularies.stages ?? {}).map(([id, s]) => (
                <TableHead key={id}>
                  {s.name}
                  <small className="block">
                    {s.yearGroups.join("–")}. évfolyam
                  </small>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pillars.map((p) => (
              <TableRow key={p.id}>
                <TableCell>
                  <button
                    className="text-link"
                    onClick={() => go("goals", { pillar: p.id })}
                  >
                    {p.name}
                  </button>
                </TableCell>
                {["", ...Object.keys(doc.vocabularies.stages ?? {})].map(
                  (st) => {
                    const c = coverage(doc, p, st);
                    return (
                      <TableCell key={st}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            go("goals", { pillar: p.id, stage: st, year: "" })
                          }
                          aria-label={`${p.name} · ${st || "Átfogó célok"}: ${c.covered}/${c.total}`}
                        >
                          {c.total ? `${c.covered} / ${c.total}` : "Nincs cél"}
                        </Button>
                      </TableCell>
                    );
                  },
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableScrollArea>
      {editing && (
        <Button variant="outline" onClick={() => go("tasks")}>
          Folytasd a teendőkkel
        </Button>
      )}
      <p className="muted text-sm">
        A fogalmakat és az előfeltételeket a tanulási térképen járhatod be.
      </p>
    </div>
  );
}
function Programmes({
  doc,
  code,
  editing,
  view,
  pillar,
  stage,
  year,
  go,
}: Props & { doc: Document }) {
  const strands = descendants(doc, pillar);
  const stageYears: number[] =
    doc.vocabularies.stages?.[stage]?.yearGroups ?? [];
  const allProgrammes = doc.entities.filter((e) => e.type === "programme");
  const programmes = allProgrammes
    .filter(
      (e) =>
        (!pillar || (e.strands ?? []).some((id: string) => strands.has(id))) &&
        (!year || (e.yearGroups ?? []).includes(Number(year))) &&
        (!stage ||
          (stage === "unassigned"
            ? !e.yearGroups?.length
            : (e.yearGroups ?? []).some((y: number) => stageYears.includes(y)))),
    )
    .sort(
      (a, b) =>
        Math.min(...(a.yearGroups ?? [])) - Math.min(...(b.yearGroups ?? [])) ||
        a.name.localeCompare(b.name, "hu"),
    );
  const units = new Map(
    doc.entities.filter((e) => e.type === "unit").map((e) => [e.id, e]),
  );
  const assigned = new Set(
    allProgrammes.flatMap((programme) => programme.units ?? []),
  );
  const unplaced = scopedUnits(doc, pillar, stage, year).filter(
    (u) => !assigned.has(u.id),
  );
  const strandName = (id: string) => {
    const strand = doc.entities.find((e) => e.type === "strand" && e.id === id);
    return strand?.code || strand?.name || id;
  };
  const params = new URLSearchParams(window.location.search);
  params.set("view", view);
  const card = (unit: Entity) => (
    <ModuleCard
      key={unit.id}
      unit={unit}
      doc={doc}
      open={() => openContent(code, editing, `unit/${unit.id}`, view)}
      map={() => go("mapping", { unit: unit.id })}
    />
  );
  return (
    <div className="workflow-stack">
      <ViewHeader title="Tanulási ívek" count={programmes.length} />
      {programmes.map((programme) => (
        <section key={programme.id} className="sequence-row">
          <div>
            <p className="muted text-sm">
              {programme.yearGroups?.length
                ? `${programme.yearGroups.join(", ")}. évfolyam`
                : "Nincs évfolyam"}
              {programme.strands?.length &&
                ` · ${programme.strands.map(strandName).join(" / ")}`}
            </p>
            <h2>
              <a
                className="text-link"
                href={contentHref(
                  base(code, editing),
                  `programme/${programme.id}`,
                  params.toString(),
                )}
              >
                {programme.name}
              </a>
            </h2>
            {programme.subtitle && (
              <p className="muted text-sm">{programme.subtitle}</p>
            )}
            {programme.status === "archived" && <Badge>Archív</Badge>}
          </div>
          <div className="module-cards">
            {(programme.units ?? []).map((id: string) => {
              const unit = units.get(id);
              return unit ? card(unit) : (
                <p key={id} className="muted text-sm">A modul nem érhető el.</p>
              );
            })}
            {!programme.units?.length && (
              <p className="muted text-sm">Még nincs modul hozzárendelve.</p>
            )}
          </div>
        </section>
      ))}
      {!programmes.length && <p>Ehhez a szűréshez nincs tanulási ív.</p>}
      {unplaced.length > 0 && (
        <section>
          <h2>Tanulási ívhez még nem rendelt modulok</h2>
          <div className="module-cards">{unplaced.map(card)}</div>
        </section>
      )}
    </div>
  );
}
function ModuleCard({
  unit,
  doc,
  open,
  map,
}: {
  unit: Entity;
  doc: Document;
  open: () => void;
  map: () => void;
}) {
  const stats = moduleStats(unit, doc);
  return (
    <Card className="module-card">
      <button className="text-left font-semibold" onClick={open}>
        {unit.name}
      </button>
      <Badge
        variant={
          unit.status === "developed" || unit.status === "tested"
            ? "success"
            : "default"
        }
      >
        {(
          {
            developed: "Kidolgozott",
            tested: "Kipróbált",
            draft: "Készülő",
            planned: "Tervezett",
            archived: "Archív",
          } as Record<string, string>
        )[unit.status] ??
          unit.status ??
          "Nincs állapot"}
      </Badge>
      <Progress
        value={stats.slots - stats.missing}
        max={stats.slots || 1}
        aria-label={`${unit.name}: kidolgozott foglalkozások`}
      />
      <p className="text-sm">
        {unit.term
          ? `${unit.term}. trimeszter · `
          : unit.semester
            ? `${unit.semester}. félév · `
            : ""}
        {stats.slots} alkalom · {stats.missing} üres hely
      </p>
      <Button variant="outline" size="sm" onClick={map}>
        {stats.linked} / {stats.goals} modulcél összerendelve
      </Button>
    </Card>
  );
}
function Stages(props: Props & { doc: Document }) {
  const { doc, pillar, stage, code, editing, go } = props;
  const rootIds = doc.curriculum.strands ?? [];
  const pillars = doc.entities.filter(
    (e) =>
      e.type === "strand" &&
      (pillar ? descendants(doc, pillar).has(e.id) : rootIds.includes(e.id)),
  );
  return (
    <div className="workflow-stack">
      <ViewHeader
        title="Szakaszok és szakaszvégi célok"
        subtitle="A szakasz leírása közös. Azt, hogy a gyerek mit ismer, mit ért és mire képes a végére, a pillérek szakaszcéljai rögzítik."
      />
      {Object.entries(doc.vocabularies.stages ?? {})
        .filter(([id]) => !stage || stage === id)
        .map(([id, s]) => (
          <Card key={id}>
            <h2>
              {s.name} · {s.yearGroups.join("–")}. évfolyam
            </h2>
            <p>{s.summary || "A szakasz leírása még hiányzik."}</p>
            {editing && (
              <details>
                <summary>A szakasz közös leírásának szerkesztése</summary>
                <StageDescription code={code} stage={id} />
              </details>
            )}
            <div className="stage-pillars">
              {pillars.map((p) => {
                const group = (p.stageOutcomes ?? []).find(
                  (g: any) => g.stage === id,
                );
                return (
                  <section key={p.id}>
                    <h3>{p.name}</h3>
                    <Badge
                      variant={group?.outcomes?.length ? "success" : "default"}
                    >
                      {group?.outcomes?.length
                        ? `${group.outcomes.length} cél`
                        : group?.summary
                          ? "Csak összefoglaló, még nincsenek célok"
                          : "Még nincs megírva"}
                    </Badge>
                    {group?.summary && (
                      <p className="text-sm">{group.summary}</p>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        go("goals", { pillar: p.id, stage: id, year: "" })
                      }
                    >
                      {group
                        ? "Nézd át a szakaszcélokat"
                        : editing
                          ? "Írd meg a szakaszcélokat"
                          : "Nézd meg a pillért"}
                    </Button>
                  </section>
                );
              })}
            </div>
            <Button
              variant="ghost"
              onClick={() => go("programmes", { stage: id, year: "" })}
            >
              Nézd meg a szakasz tanulási ívét
            </Button>
          </Card>
        ))}
    </div>
  );
}
export function StageDescription({
  code,
  stage,
}: {
  code: string;
  stage: string;
}) {
  const q = useQuery({
    queryKey: ["curriculum", code, "metadata", true],
    queryFn: () => read<Envelope<any>>(code + "/metadata/", true),
  });
  if (!q.data) return <ErrorPanel error={q.error ?? undefined} />;
  return (
    <StageDescriptionForm
      key={stage}
      code={code}
      stage={stage}
      initial={q.data}
    />
  );
}
function StageDescriptionForm({
  code,
  stage,
  initial,
}: {
  code: string;
  stage: string;
  initial: Envelope<any>;
}) {
  const [text, setText] = useState(
      initial.data.vocabularies.stages[stage].summary ?? "",
    ),
    [original, setOriginal] = useState(text),
    [revision, setRevision] = useState(initial.revision),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const clean = useDirty(text !== original);
  return (
    <div className="workflow-stack">
      <Field>
        A szakasz közös leírása
        <Textarea value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <ErrorPanel error={error} />
      <Button
        disabled={busy || text === original}
        onClick={async () => {
          setBusy(true);
          try {
            const vocab = structuredClone(initial.data.vocabularies);
            vocab.stages[stage].summary = text;
            const r = await write(code + "/metadata/", "PUT", revision, {
              vocabularies: vocab,
            });
            setRevision(r.revision);
            setOriginal(text);
            clean();
            await client.invalidateQueries({ queryKey: ["curriculum", code] });
          } catch (e) {
            setError(e as Error);
          } finally {
            setBusy(false);
          }
        }}
      >
        Szakaszleírás mentése
      </Button>
    </div>
  );
}
function Goals(props: Props & { doc: Document }) {
  const { doc, pillar, stage, code, editing, go } = props;
  const current = doc.entities.find(
    (e) => e.type === "strand" && e.id === pillar,
  );
  const supporters = supportIndex(doc);
  return (
    <div className="workflow-stack">
      <ViewHeader
        title="Pillér- és szakaszcélok"
        subtitle="Mit tudjon, mit értsen és mire legyen képes a gyerek? Minden cél mellett látható, hány modul dolgozik érte."
      />
      <div className="workflow-breadcrumbs">
        <Button variant="outline" onClick={() => go("overview")}>
          Kurikulum és lefedettség
        </Button>
        <Button variant="outline" onClick={() => go("stages")}>
          Szakaszok
        </Button>
        <Button variant="outline" onClick={() => go("programmes")}>
          Tanulási ív
        </Button>
      </div>
      {!current ? (
        <div className="workflow-summary">
          {doc.entities
            .filter((e) => e.type === "strand")
            .map((p) => (
              <Card key={p.id}>
                <button
                  className="text-link text-left"
                  onClick={() => go("goals", { pillar: p.id })}
                >
                  {p.name}
                </button>
                <p>
                  {goalsOf(p).length} cél ·{" "}
                  {goalsOf(p).filter((g) => supporters.has(g.reference)).length}{" "}
                  célhoz kapcsolódik modul
                </p>
                <p className="text-sm muted">{p.summary}</p>
              </Card>
            ))}
        </div>
      ) : (
        <>
          <h2>{current.name}</h2>
          <p>{current.summary}</p>
          {!!current.subStrands?.length && (
            <div className="workflow-breadcrumbs">
              {current.subStrands.map((id: string) => (
                <Button
                  key={id}
                  variant="outline"
                  size="sm"
                  onClick={() => go("goals", { pillar: id })}
                >
                  {doc.entities.find((e) => e.type === "strand" && e.id === id)
                    ?.name ?? id}
                </Button>
              ))}
            </div>
          )}
          <div
            className="workflow-breadcrumbs"
            aria-label="A pillér céljainak szakaszai"
          >
            <Button
              variant={!stage ? "secondary" : "outline"}
              onClick={() => go("goals", { stage: "", year: "" })}
            >
              Átfogó pillércélok · {current.outcomes?.length ?? 0}
            </Button>
            {Object.entries(doc.vocabularies.stages ?? {}).map(([id, s]) => (
              <Button
                key={id}
                variant={stage === id ? "secondary" : "outline"}
                onClick={() => go("goals", { stage: id, year: "" })}
              >
                {s.yearGroups.join("–")}. ·{" "}
                {(current.stageOutcomes ?? []).find((g: any) => g.stage === id)
                  ?.outcomes?.length ?? 0}
              </Button>
            ))}
          </div>
          <GoalEditor
            key={`${current.id}:${stage}`}
            code={code}
            editing={editing}
            owner={current}
            stage={stage === "unassigned" ? "" : stage}
            doc={doc}
          />
        </>
      )}
    </div>
  );
}
function GoalEditor({
  code,
  editing,
  owner,
  stage,
  doc,
}: {
  code: string;
  editing: boolean;
  owner: Entity;
  stage: string;
  doc: Document;
}) {
  const q = useQuery({
    queryKey: ["curriculum", code, "goal-editor", owner.id, editing],
    queryFn: () =>
      read<Envelope<any>>(code + `/entities/strand/${owner.id}/`, editing),
  });
  if (q.error) return <ErrorPanel error={q.error} />;
  if (!q.data) return <p role="status">Célok betöltése…</p>;
  return (
    <GoalForm
      code={code}
      editing={editing}
      stage={stage}
      doc={doc}
      initial={q.data}
    />
  );
}
function GoalForm({
  code,
  editing,
  stage,
  doc,
  initial,
}: {
  code: string;
  editing: boolean;
  stage: string;
  doc: Document;
  initial: Envelope<any>;
}) {
  const [entity, setEntity] = useState<Entity>(() =>
      structuredClone(initial.data.entity),
    ),
    [original, setOriginal] = useState(() =>
      JSON.stringify(initial.data.entity),
    ),
    [revision, setRevision] = useState(initial.revision),
    [error, setError] = useState<Error>(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const [text, setText] = useState("");
  const client = useQueryClient();
  const clean = useDirty(JSON.stringify(entity) !== original || !!text.trim());
  const group = stage
    ? (entity.stageOutcomes ?? []).find((g: any) => g.stage === stage)
    : null;
  const outcomes: Outcome[] = stage ? (group?.outcomes ?? []) : (entity.outcomes ?? []);
  const support = supportIndex(doc);
  function update(values: any[], summary?: string) {
    setEntity(replaceGoals(entity, stage, values, summary));
  }
  function updateGoal(index: number, goal: Outcome) {
    update(outcomes.map((old, i) => (i === index ? goal : old)));
  }
  function add(value: string) {
    update([...outcomes, { id: newGoalId(), text: value }]);
    setText("");
  }
  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      const r = await write(
        code + `/entities/strand/${entity.id}/`,
        "PUT",
        revision,
        { entity },
      );
      setOriginal(JSON.stringify(entity));
      setRevision(r.revision);
      clean();
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      setMessage("A célokat mentettük. A lefedettség és a teendők frissültek.");
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  const stageName = doc.vocabularies.stages?.[stage]?.name;
  return (
    <Card className="workflow-stack">
      <h2>{stageName ?? "Átfogó pillércélok"}</h2>
      <Provenance
        entity={initial.data.entity}
        field={stage ? "stageOutcomes" : "outcomes"}
      />
      {stage && (
        <Field>
          A szakasz végére elérendő állapot
          {editing ? (
            <Textarea
              value={group?.summary ?? ""}
              onChange={(e) => update(outcomes, e.target.value)}
            />
          ) : (
            <p>{group?.summary || "Még nincs összefoglaló."}</p>
          )}
        </Field>
      )}
      {editing && (
        <ChapterEditor
          goals={outcomes}
          disabled={busy}
          createId={newGoalId}
          protectedIds={
            new Set(
              outcomes
                .filter((o) => support.has(`strand/${entity.id}#${o.id}`))
                .map((o) => o.id),
            )
          }
          onApply={update}
        />
      )}
      {!outcomes.length && (
        <p className="muted">
          Itt még nincsenek külön felvett tanulási eredmények.
          {group?.summary
            ? " Az összefoglalóból kiindulva felveheted a mérhető célokat."
            : ""}
        </p>
      )}
      {outcomes.map((o, index) => (
        <section className="goal-edit-row" key={o.id}>
          <div>
            <ChapterTitle goals={outcomes} index={index} />
            {editing && (
              <ChapterField
                goals={outcomes}
                goal={o}
                onChange={(next) => updateGoal(index, next)}
              />
            )}
            {editing ? (
              <Field>
                Tanulási eredmény
                <Textarea
                  value={o.text}
                  onChange={(e) => updateGoal(index, { ...o, text: e.target.value })}
                />
              </Field>
            ) : (
              <p>{o.text}</p>
            )}
          </div>
          <details>
            <summary>
              {support.get(`strand/${entity.id}#${o.id}`)?.size ?? 0} modul
              dolgozik érte
            </summary>
            {[...(support.get(`strand/${entity.id}#${o.id}`) ?? [])].map(
              (id) => (
                <button
                  key={id}
                  className="text-link block"
                  onClick={() =>
                    openContent(code, editing, `unit/${id}`, "goals")
                  }
                >
                  {doc.entities.find((e) => e.type === "unit" && e.id === id)
                    ?.name ?? id}
                </button>
              ),
            )}
            {!support.has(`strand/${entity.id}#${o.id}`) && (
              <p className="muted">Még nincs hozzá kapcsolódó modulcél.</p>
            )}
          </details>
        </section>
      ))}
      {editing && (
        <>
          <div className="workflow-stack">
            <h3>
              {stage ? "Szakaszvégi cél felvétele" : "Pillércél felvétele"}
            </h3>
            <Field>
              Új tanulási eredmény
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Mi a tanulási eredmény?"
              />
            </Field>
            <Button
              variant="outline"
              disabled={!text.trim()}
              onClick={() => add(text.trim())}
            >
              Add a célokhoz
            </Button>
          </div>
          {stage && group?.summary && (
            <details>
              <summary>Emelj ki célokat az összefoglalóból</summary>
              <p className="muted text-sm">
                Ezek a leírás mondatai. Csak azt vedd fel célként, amelyik
                tanulási eredményt fogalmaz meg; utána átírhatod.
              </p>
              {String(group.summary)
                .split(/(?<=[.!?])\s+/)
                .filter(
                  (s) => s.trim() && !outcomes.some((o: any) => o.text === s),
                )
                .map((sentence, index) => (
                  <div key={index} className="suggested-goal">
                    <p>{sentence}</p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => add(sentence)}
                    >
                      Felveszem célként
                    </Button>
                  </div>
                ))}
            </details>
          )}
          <ErrorPanel error={error} />
          <Button
            disabled={
              busy || JSON.stringify(entity) === original || !!text.trim()
            }
            onClick={() => void save()}
          >
            Célok mentése
          </Button>
          <small>
            A mentés azonnal megjelenik a böngészőben. A szövegmezőbe írt új
            célt előbb add a listához.
          </small>
          <p role="status">{message}</p>
        </>
      )}
    </Card>
  );
}
function Mapping(props: Props & { doc: Document }) {
  const { doc, pillar, stage, year, code, editing, go } = props;
  const units = scopedUnits(doc, pillar, stage, year);
  const requested = new URLSearchParams(window.location.search).get("unit");
  const unit =
    units.find((u) => u.id === requested) ??
    (requested
      ? doc.entities.find((e) => e.type === "unit" && e.id === requested)
      : units[0]);
  return (
    <div className="workflow-stack">
      <ViewHeader
        title="Modulcélok összerendelése"
        subtitle="Válassz modulcélt, majd jelöld meg, mely pillér- vagy szakaszcélért dolgozik. A kapcsolat nem jelent előfeltételt."
      />
      <Field>
        Modul
        <Select
          value={unit?.id ?? ""}
          onChange={(e) => go("mapping", { unit: e.target.value })}
        >
          {unit && !units.includes(unit) && (
            <option value={unit.id}>{unit.name}</option>
          )}
          {units.map((u) => {
            const s = moduleStats(u, doc);
            return (
              <option key={u.id} value={u.id}>
                {yearsOf(u, doc).join(", ")}. év · {u.name} · {s.linked}/
                {s.goals} összerendelve
              </option>
            );
          })}
        </Select>
      </Field>
      {unit ? (
        <MappingEntity
          key={unit.id}
          unit={unit}
          code={code}
          editing={editing}
          doc={doc}
        />
      ) : (
        <p>
          Ehhez a szűréshez még nincs modul. Előbb hozz létre egyet a
          tartalomnézetben.
        </p>
      )}
    </div>
  );
}
function MappingEntity({
  unit,
  code,
  editing,
  doc,
}: {
  unit: Entity;
  code: string;
  editing: boolean;
  doc: Document;
}) {
  const q = useQuery({
    queryKey: ["curriculum", code, "mapping-entity", unit.id, editing],
    queryFn: () =>
      read<Envelope<any>>(code + `/entities/unit/${unit.id}/`, editing),
  });
  if (q.error) return <ErrorPanel error={q.error} />;
  if (!q.data) return <p role="status">Modulcélok betöltése…</p>;
  return (
    <MappingForm code={code} editing={editing} doc={doc} initial={q.data} />
  );
}
function MappingForm({
  code,
  editing,
  doc,
  initial,
}: {
  code: string;
  editing: boolean;
  doc: Document;
  initial: Envelope<any>;
}) {
  const [entity, setEntity] = useState<Entity>(() =>
      structuredClone(initial.data.entity),
    ),
    [original, setOriginal] = useState(() =>
      JSON.stringify(initial.data.entity),
    ),
    [revision, setRevision] = useState(initial.revision),
    [selected, setSelected] = useState(0),
    [query, setQuery] = useState(""),
    [all, setAll] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<Error>(),
    [saved, setSaved] = useState(false);
  const client = useQueryClient();
  const dirty = JSON.stringify(entity) !== original;
  const clean = useDirty(dirty);
  const saveLabel = busy
    ? "Mentés…"
    : saved && !dirty
      ? "Mentve"
      : "Összerendelések mentése";
  const goals = doc.entities
    .filter((e) => e.type === "strand")
    .flatMap((e) =>
      goalsOf(e).map((g) => ({ ...g, pillar: e.name, pillarId: e.id })),
    );
  const current = entity.learningOutcomes?.[selected];
  const own = new Set(entity.strands ?? []);
  // Candidate filtering never changes existing links; every selection is explicit.
  let changed = true;
  while (changed) {
    changed = false;
    for (const e of doc.entities.filter((e) => e.type === "strand"))
      if (
        !own.has(e.id) &&
        (e.subStrands ?? []).some((id: string) => own.has(id))
      ) {
        own.add(e.id);
        changed = true;
      }
  }
  const candidates = goals.filter(
    (g) =>
      (all || !own.size || own.has(g.pillarId)) &&
      `${g.pillar} ${g.text}`
        .toLocaleLowerCase("hu")
        .includes(query.toLocaleLowerCase("hu")),
  );
  const ownStageKeys = Object.entries(doc.vocabularies.stages ?? {})
    .filter(([, s]) =>
      s.yearGroups.some((y: number) => yearsOf(entity, doc).includes(y)),
    )
    .map(([id]) => id);
  const rank = (goal: any) =>
    (entity.strands?.includes(goal.pillarId) ? 0 : 20) +
    (goal.stage ? (ownStageKeys.includes(goal.stage) ? 0 : 10) : 1);
  candidates.sort((a, b) => rank(a) - rank(b));
  function toggle(ref: string) {
    if (!current || !editing) return;
    const has = current.supports?.includes(ref);
    setEntity({
      ...entity,
      learningOutcomes: entity.learningOutcomes.map((o: any, i: number) =>
        i === selected
          ? {
              ...o,
              supports: has
                ? o.supports.filter((s: string) => s !== ref)
                : [...(o.supports ?? []), ref],
            }
          : o,
      ),
    });
  }
  async function save() {
    setBusy(true);
    setError(undefined);
    try {
      const r = await write(
        code + `/entities/unit/${entity.id}/`,
        "PUT",
        revision,
        { entity },
      );
      setRevision(r.revision);
      setOriginal(JSON.stringify(entity));
      clean();
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      setSaved(true);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="workflow-breadcrumbs">
        <Button
          variant="outline"
          onClick={() =>
            openContent(code, editing, `unit/${entity.id}`, "mapping")
          }
        >
          Nyisd meg a modul teljes tartalmát
        </Button>
        <Badge>
          {
            (entity.learningOutcomes ?? []).filter(
              (o: any) => o.supports?.length,
            ).length
          }{" "}
          / {entity.learningOutcomes?.length ?? 0} modulcél összerendelve
        </Badge>
      </div>
      <div className="mapping-columns">
        <Card>
          <h2>{entity.name}: modulcélok</h2>
          <Provenance entity={initial.data.entity} field="learningOutcomes" />
          {!entity.learningOutcomes?.length && (
            <p>
              A modulnak még nincsenek céljai. A teljes tartalom megnyitásával
              felveheted őket.
            </p>
          )}
          {(entity.learningOutcomes ?? []).map((o: any, index: number) => (
            <section key={o.id}>
              <ChapterTitle goals={entity.learningOutcomes} index={index} />
              <Button
                className="goal-select"
                variant={index === selected ? "secondary" : "ghost"}
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
              >
                {o.text}
              </Button>
              <small>{o.supports?.length ?? 0} célhoz kapcsolódik</small>
              {(o.supports ?? []).map((ref: string) => (
                <div key={ref} className="mapped-goal">
                  <p>{goals.find((g) => g.reference === ref)?.text ?? ref}</p>
                  {editing && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Összerendelés eltávolítása"
                      onClick={() => {
                        setEntity({
                          ...entity,
                          learningOutcomes: entity.learningOutcomes.map(
                            (v: any, i: number) =>
                              i === index
                                ? {
                                    ...v,
                                    supports: v.supports.filter(
                                      (s: string) => s !== ref,
                                    ),
                                  }
                                : v,
                          ),
                        });
                      }}
                    >
                      Eltávolítás
                    </Button>
                  )}
                </div>
              ))}
            </section>
          ))}
        </Card>
        <Card>
          <h2>Pillér- és szakaszcélok</h2>
          <Field>
            Keress célt
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </Field>
          <Field className="check">
            <Input
              type="checkbox"
              checked={all}
              onChange={(e) => setAll(e.target.checked)}
            />
            Minden pillér céljai
          </Field>
          <p className="muted text-sm">
            {current
              ? `A kijelölt modulcél: ${current.text}`
              : "Válassz egy modulcélt."}
          </p>
          {candidates.map((g) => (
            <label className="mapping-target" key={g.reference}>
              <Checkbox
                disabled={!editing || !current}
                checked={!!current?.supports?.includes(g.reference)}
                onCheckedChange={() => toggle(g.reference)}
                aria-label={`Kapcsold a modulcélt ehhez: ${g.text}`}
              />
              <span>
                <small>
                  {g.pillar} ·{" "}
                  {g.stage
                    ? (doc.vocabularies.stages?.[g.stage]?.name ?? g.stage)
                    : "Átfogó pillércél"}
                </small>
                <span className="block">{g.text}</span>
              </span>
            </label>
          ))}
          {!candidates.length && (
            <p>
              Nincs ilyen cél. A „Minden pillér céljai” kapcsolóval más
              területek is kereshetők.
            </p>
          )}
        </Card>
      </div>
      {editing && (
        <>
          <ErrorPanel error={error} />
          <Button
            type="button"
            disabled={busy || !dirty}
            aria-busy={busy}
            aria-label={saveLabel}
            className={busy ? undefined : "disabled:opacity-100"}
            onClick={() => void save()}
          >
            <span role="status" aria-live="polite">
              {saveLabel}
            </span>
          </Button>
        </>
      )}
    </>
  );
}
export function GroupedTasks({
  code,
  tasks,
  pillar,
  stage,
  year,
  go,
}: {
  code: string;
  tasks: any[];
  pillar: string;
  stage: string;
  year: string;
  go: Go;
}) {
  const q = useWorkflowDocument(code, true);
  const [by, setBy] = useState("rule");
  const [expanded, setExpanded] = useState(new Set(["B"]));
  const [showAll, setShowAll] = useState(new Set<string>());
  function toggle(group: string) {
    setExpanded((old) => {
      const next = new Set(old);
      if (next.has(group)) next.delete(group);
      else next.add(group);
      return next;
    });
  }
  if (q.error) return <ErrorPanel error={q.error} />;
  if (!q.data) return <p role="status">Teendők csoportosítása…</p>;
  const doc = q.data,
    groups = groupedTasks(tasks, doc, by, pillar, stage, year);
  function action(task: any) {
    const ref = task.details.entity;
    if (task.code === "B") go("mapping", { unit: ref?.split("/")[1] ?? "" });
    else if (task.code === "A7")
      go("goals", {
        pillar: ref?.split("/")[1] ?? "",
        stage: task.details.detail,
        year: "",
      });
    else if (ref)
      openContent(
        code,
        true,
        ref + (task.details.field ? "#" + task.details.field : ""),
        "tasks",
      );
  }
  return (
    <div className="workflow-stack">
      <div className="workflow-breadcrumbs">
        <Button
          variant={by === "rule" ? "default" : "outline"}
          aria-pressed={by === "rule"}
          onClick={() => setBy("rule")}
        >
          Feladattípus szerint
        </Button>
        <Button
          variant={by === "area" ? "default" : "outline"}
          aria-pressed={by === "area"}
          onClick={() => setBy("area")}
        >
          Terület szerint
        </Button>
        <Badge>
          {[...groups.values()].reduce((n, t) => n + t.length, 0)} nyitott
          teendő
        </Badge>
      </div>
      <p className="muted">
        A lista a mentett tartalomból készül. A hiány pótlásakor a feladat
        automatikusan eltűnik; az átnézés és a döntés külön művelet.
      </p>
      {[...groups.entries()]
        .sort(([a], [b]) =>
          a === "B" ? -1 : b === "B" ? 1 : a.localeCompare(b),
        )
        .map(([group, items]) => {
          const label =
            by === "rule"
              ? (taskLabels[group] ?? group)
              : (doc.entities.find((e) => e.type === "strand" && e.id === group)
                  ?.name ?? "Egyéb terület");
          const rows = new Map<string, any[]>();
          for (const t of items) {
            const key = t.details.entity ?? t.id;
            if (!rows.has(key)) rows.set(key, []);
            rows.get(key)!.push(t);
          }
          return (
            <Card key={group}>
              <h2>
                <button
                  onClick={() => toggle(group)}
                  aria-expanded={expanded.has(group)}
                >
                  {label}
                </button>{" "}
                <Badge>
                  {rows.size} érintett tartalom · {items.length} teendő
                </Badge>
              </h2>
              {expanded.has(group) && (
                <>
                  {group === "B" &&
                    (() => {
                      const units = scopedUnits(
                        doc,
                        pillar,
                        stage,
                        year,
                      ).filter((u) => moduleStats(u, doc).goals > 0);
                      const done = units.filter(
                        (u) =>
                          moduleStats(u, doc).linked ===
                          moduleStats(u, doc).goals,
                      ).length;
                      return (
                        <div>
                          <small>
                            {done}/{units.length} modul minden célja
                            összerendelve
                          </small>
                          <Progress
                            value={done}
                            max={units.length || 1}
                            aria-label="Modulcélok összerendelésének készültsége"
                          />
                        </div>
                      );
                    })()}
                  {[...rows.values()]
                    .sort((a, b) => {
                      const first = doc.entities.find(
                          (e) => `${e.type}/${e.id}` === a[0].details.entity,
                        ),
                        second = doc.entities.find(
                          (e) => `${e.type}/${e.id}` === b[0].details.entity,
                        );
                      return (
                        (first ? (yearsOf(first, doc)[0] ?? 99) : 99) -
                          (second ? (yearsOf(second, doc)[0] ?? 99) : 99) ||
                        a[0].details.name.localeCompare(b[0].details.name, "hu")
                      );
                    })
                    .slice(0, showAll.has(group) ? rows.size : 8)
                    .map((entries) => {
                      const t = entries[0],
                        unit = doc.entities.find(
                          (e) => `${e.type}/${e.id}` === t.details.entity,
                        );
                      return (
                        <section key={t.id} className="workflow-task">
                          <div>
                            <h3>{t.details.name}</h3>
                            <p className="muted text-sm">
                              {unit
                                ? yearsOf(unit, doc)
                                    .map((y) => `${y}. évfolyam`)
                                    .join(", ")
                                : ""}
                              {t.code === "B" && unit
                                ? ` · ${moduleStats(unit, doc).linked}/${moduleStats(unit, doc).goals} modulcél összerendelve`
                                : ` · ${entries.length} tennivaló`}
                            </p>
                            {t.assignees?.length > 0 && (
                              <small>
                                Felelős:{" "}
                                {t.assignees.map((p: any) => p.name).join(", ")}
                              </small>
                            )}
                            <details>
                              <summary>Nézd meg a részleteket</summary>
                              {entries.map((t) => (
                                <p key={t.id}>
                                  {t.details.label}:{" "}
                                  {t.details.detail || t.details.field}
                                </p>
                              ))}
                            </details>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={!t.details.entity}
                            onClick={() => action(t)}
                          >
                            {t.code === "B"
                              ? "Összerendelés"
                              : t.code === "A7"
                                ? "Szakaszcélok megírása"
                                : t.details.mode === "review"
                                  ? "Átnézés"
                                  : "Hiány pótlása"}
                          </Button>
                        </section>
                      );
                    })}
                  {rows.size > 8 && (
                    <Button
                      variant="ghost"
                      onClick={() =>
                        setShowAll((old) => {
                          const next = new Set(old);
                          if (next.has(group)) next.delete(group);
                          else next.add(group);
                          return next;
                        })
                      }
                    >
                      {showAll.has(group)
                        ? "Mutass kevesebbet"
                        : `Mutasd mind a ${rows.size} tartalmat`}
                    </Button>
                  )}
                </>
              )}
            </Card>
          );
        })}
      {!groups.size && (
        <Card>
          <p>Ebben a szűrésben nincs nyitott teendő.</p>
        </Card>
      )}
    </div>
  );
}
