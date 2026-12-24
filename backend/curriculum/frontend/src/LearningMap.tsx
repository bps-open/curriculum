import { InspectorPanel } from "@bps/ui/react";
import { ViewHeader } from "./ViewHeader";
import { Button, Field, Input, Textarea, Select } from "@bps/ui/react";
import { useState } from "react";
import Markdown from "react-markdown";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Plus,
  Target,
} from "lucide-react";
import { useDirty } from "./Content";
import type { Document } from "./workflow-model";
import { entityFor, outcomeField } from "./provenance";
import { Provenance, RelationOrigin } from "./OriginLabels";
import {
  depths,
  nodeStages,
  filteredNodes,
  type Graph,
  type Link,
  type MapData,
  type Node,
  type Placement,
  outcomeKinds,
  relationNames,
} from "./model";

export function LearningMap({
  data,
  pillar,
  stage,
  year,
  view,
  select,
  editing,
  create,
}: {
  data: MapData;
  pillar: string;
  stage?: string;
  year: string;
  view: string;
  select: (node: Node) => void;
  editing: boolean;
  create: () => void;
}) {
  const [query, setQuery] = useState("");
  let nodes = filteredNodes(data, pillar, year, stage).filter((n) =>
    n.name.toLocaleLowerCase("hu").includes(query.toLocaleLowerCase("hu")),
  );
  if (view === "outcomes" || view === "progression" || view === "prerequisites")
    nodes = nodes.filter((n) => n.type === "outcome");
  if (view === "concepts") nodes = nodes.filter((n) => n.type === "concept");
  const byRef = new Map(data.nodes.map((n) => [n.reference, n]));
  function linked(node: Node) {
    return [
      ...data.graph.relations.filter((l) => l.source === node.reference),
      ...data.conceptRelations.filter((l) => l.source === node.reference),
    ];
  }
  return (
    <>
      <ViewHeader
        className="page-heading"
        title={
          <>
            {{
              map: "Mit, mikor és mire építve?",
              outcomes: "Tanulási eredmények",
              concepts: "Fogalmi háló",
              prerequisites: "Mire épül a tanulás?",
              progression: "Fejlődési utak",
            }[view] ?? "Tanulási térkép"}
          </>
        }
        overline={
          <>
            {pillar
              ? data.pillars.find((p) => p.id === pillar)?.name
              : "A teljes kurikulum"}
            {stage && data.stages[stage] ? " · " + data.stages[stage].name : ""}
            {year ? " · " + year + ". évfolyam" : ""}
          </>
        }
        subtitle="Fogalmak, előfeltételek és egymásra épülő tudás."
        actions={
          editing ? (
            <Button onClick={create}>
              <Plus size={17} />
              Eredmény felvétele
            </Button>
          ) : undefined
        }
      />
      <Field className="field">
        <span>Szűrés a térképen</span>
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Eredmény vagy fogalom neve…"
        />
      </Field>
      <div className="map-legend">
        <span>
          <Target size={14} />
          Tanulási eredmény
        </span>
        <span className="pill">Fogalom</span>
        <span className="muted text-sm">
          A kapcsolat iránya és jelentése minden sornál látszik.
        </span>
      </div>
      {!nodes.length && (
        <div className="empty">
          <Target size={32} />
          <h2>Építsd fel a tanulás következő lépéseit.</h2>
          <p className="muted">
            Ehhez a szűréshez még nincs elhelyezett eredmény vagy fogalom. Nézd
            meg a pillér összes eredményét, vagy adj hozzá új eredményt.
          </p>
        </div>
      )}
      {view === "progression" ? (
        <div className="progression">
          {Object.entries(depths).map(([depth, label]) => (
            <section key={depth}>
              <h2>{label}</h2>
              {nodes
                .filter((n) =>
                  data.graph.placements.some(
                    (p) => p.outcome === n.reference && p.depth === depth,
                  ),
                )
                .map((n) => (
                  <button
                    className="map-node"
                    onClick={() => select(n)}
                    key={n.reference}
                  >
                    <strong>{n.name}</strong>
                    <small>{placementText(n, data)}</small>
                  </button>
                ))}
            </section>
          ))}
          <section>
            <h2>Meglévő szakasz- vagy éves célok</h2>
            {nodes
              .filter(
                (n) =>
                  n.years.length &&
                  !data.graph.placements.some((p) => p.outcome === n.reference),
              )
              .map((n) => (
                <button
                  className="map-node"
                  onClick={() => select(n)}
                  key={n.reference}
                >
                  <strong>{n.name}</strong>
                  <small>{placementText(n, data)}</small>
                </button>
              ))}
          </section>
          <section>
            <h2>Elhelyezésre vár</h2>
            {nodes
              .filter(
                (n) =>
                  !n.years.length &&
                  !data.graph.placements.some((p) => p.outcome === n.reference),
              )
              .map((n) => (
                <button
                  className="map-node"
                  onClick={() => select(n)}
                  key={n.reference}
                >
                  {n.name}
                </button>
              ))}
          </section>
        </div>
      ) : (
        <div className="learning-list">
          {nodes.map((node) => (
            <article key={node.reference} className="learning-row">
              <button className="learning-main" onClick={() => select(node)}>
                <span className="node-symbol">
                  {node.type === "outcome" ? (
                    <Target size={18} />
                  ) : (
                    <span>F</span>
                  )}
                </span>
                <span>
                  <span className="eyebrow">
                    {node.type === "concept"
                      ? "Fogalom"
                      : (outcomeKinds[node.kind ?? ""] ?? "Tanulási eredmény")}
                  </span>
                  <strong>{node.name}</strong>
                  <small>{placementText(node, data)}</small>
                </span>
                <ChevronRight size={18} />
              </button>
              {linked(node).length > 0 && (
                <ul className="connection-list">
                  {linked(node).map((link, i) => (
                    <li key={i}>
                      <span>
                        {relationNames[link.relation] ?? link.relation}
                      </span>
                      <ArrowRight size={14} />
                      <button
                        className="text-link"
                        onClick={() => {
                          const target = byRef.get(link.target);
                          if (target) select(target);
                        }}
                      >
                        {byRef.get(link.target)?.name ?? link.target}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      )}
      {view === "prerequisites" && data.priorKnowledge.length > 0 && (
        <details className="section">
          <summary>Modulokhoz rögzített korábbi előfeltételek</summary>
          <p className="muted text-sm">
            Ezek megvalósításokhoz tartoznak. Nem alakítjuk automatikusan
            eredmények közötti függéssé.
          </p>
          {data.priorKnowledge.map((p) => (
            <section key={p.owner}>
              <h3>{p.name}</h3>
              <ul>
                {p.items.map((item, i) => (
                  <li key={i}>{item.text ?? item.ref}</li>
                ))}
              </ul>
            </section>
          ))}
        </details>
      )}
    </>
  );
}
function placementText(node: Node, data: MapData) {
  const placements = data.graph.placements.filter(
    (p) => p.outcome === node.reference,
  );
  if (placements.length)
    return placements
      .map((p) =>
        [
          p.stage ? (data.stages[p.stage]?.name ?? p.stage) : "",
          p.yearGroups.length ? p.yearGroups.join(", ") + ". évfolyam" : "",
          depths[p.depth],
        ]
          .filter(Boolean)
          .join(" · "),
      )
      .join(" / ");
  const stages = nodeStages(node, data).map(
    (key) => data.stages[key]?.name ?? key,
  );
  if (stages.length)
    return (
      stages.join(" / ") +
      (node.years.length ? " · " + node.years.join(", ") + ". évfolyam" : "")
    );
  return node.years.length
    ? node.years.join(", ") + ". évfolyam"
    : "Szakaszhoz még nincs rendelve";
}

export function Inspector({
  node,
  data,
  document,
  editing,
  select,
  saveGraph,
  saveOutcome,
  openOwner,
  close,
}: {
  node?: Node;
  data: MapData;
  document?: Document;
  editing: boolean;
  select: (n: Node) => void;
  saveGraph: (g: Graph) => Promise<void>;
  saveOutcome: (reference: string, text: string, kind?: string) => Promise<void>;
  openOwner: (ref: string) => void;
  close: () => void;
}) {
  const hasKind = !node?.owner.startsWith("strand/");
  const [editingResult, setEditingResult] = useState(false);
  const [resultText, setResultText] = useState(node?.name ?? "");
  const [resultKind, setResultKind] = useState(node?.kind ?? "skill");
  const [editingLinks, setEditingLinks] = useState(false);
  const [graph, setGraph] = useState<Graph>(() => structuredClone(data.graph));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const markClean = useDirty(
    (editingLinks && JSON.stringify(graph) !== JSON.stringify(data.graph)) ||
      (editingResult &&
        (resultText !== node?.name ||
          (hasKind && resultKind !== (node?.kind ?? "skill")))),
  );
  const lookup = (ref: string) => data.nodes.find((n) => n.reference === ref);
  async function save() {
    setBusy(true);
    setError("");
    try {
      await saveGraph(graph);
      markClean();
      setEditingLinks(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nem sikerült a mentés.");
    } finally {
      setBusy(false);
    }
  }
  const outgoing = node
    ? data.graph.relations.filter((l) => l.source === node.reference)
    : [];
  const incoming = node
    ? data.graph.relations.filter((l) => l.target === node.reference)
    : [];
  return (
    <InspectorPanel
      id="learning-inspector"
      tabIndex={-1}
      aria-label="A kiválasztott elem részletei"
      title="Kapcsolatok és teendők"
      onClose={close}
    >
      {!node ? (
        <>
          <section>
            <h3>A tanulás szerkezete</h3>
            <p>
              Válassz egy eredményt vagy fogalmat. Itt látszik, mire épül, mi
              kapcsolódik hozzá és hová vezet tovább.
            </p>
          </section>
          <section>
            <h3>Mikor tanulható?</h3>
            <p>
              Az ajánlott évfolyam és az előfeltétel külön adat. Ugyanaz a
              fogalom több szakaszban, más mélységben térhet vissza.
            </p>
          </section>
        </>
      ) : (
        <>
          <section>
            <span className="eyebrow">
              {node.type === "outcome" ? "Tanulási eredmény" : "Fogalom"}
            </span>
            <h2>{node.name}</h2>
            <Provenance
              entity={entityFor(document, node.owner)}
              field={
                node.type === "outcome"
                  ? outcomeField(entityFor(document, node.owner), node)
                  : "name"
              }
            />
            {node.type === "concept" && (
              <>
                <Provenance
                  compact
                  entity={entityFor(document, node.owner)}
                  field={
                    entityFor(document, node.owner)?.body ? "body" : "summary"
                  }
                />
                <Markdown>
                  {entityFor(document, node.owner)?.body ||
                    entityFor(document, node.owner)?.summary ||
                    "Még nincs megadott magyarázat."}
                </Markdown>
              </>
            )}
            {editing && node.type === "outcome" && node.owner !== "curriculum" && (
              <>
                <button
                  className="text-link block"
                  onClick={() => {
                    setResultText(node.name);
                    setResultKind(node.kind ?? "skill");
                    setEditingResult(!editingResult);
                  }}
                >
                  Eredmény szerkesztése
                </button>
                {editingResult && (
                  <div className="section">
                    <Field className="field">
                      <span>Eredmény</span>
                      <Textarea
                        aria-label="Eredmény"
                        rows={4}
                        value={resultText}
                        onChange={(e) => setResultText(e.target.value)}
                      />
                    </Field>
                    {hasKind && (
                      <Field className="field">
                        <span>Célfajta</span>
                        <Select
                          value={resultKind}
                          onChange={(e) => setResultKind(e.target.value)}
                        >
                          {Object.entries(outcomeKinds).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </Select>
                      </Field>
                    )}
                    <Button
                      variant={"default"}
                      size={"sm"}
                      disabled={busy || !resultText.trim()}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await saveOutcome(
                            node.reference,
                            resultText,
                            hasKind ? resultKind : undefined,
                          );
                          markClean();
                          setEditingResult(false);
                          setError("");
                        } catch (e) {
                          setError((e as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      Eredmény mentése
                    </Button>
                    {error && <p role="alert">{error}</p>}
                  </div>
                )}
              </>
            )}
            <button
              className="text-link"
              onClick={() => openOwner(node.reference)}
            >
              <ArrowUpRight size={14} />
              {editing
                ? "Tartalom és eredmények szerkesztése"
                : "Kapcsolódó tartalom megnyitása"}
            </button>
          </section>
          {!outgoing.length && !incoming.length && (
            <p className="muted text-sm">
              Ehhez az elemhez még nincs rögzített előfeltétel vagy továbblépés.
              A kapcsolódó tartalom ettől még megnyitható.
            </p>
          )}
          {!!node.supports?.length && (
            <section>
              <h3>Ezekért a célokért dolgozik</h3>
              <Provenance
                compact
                entity={entityFor(document, node.owner)}
                field={outcomeField(entityFor(document, node.owner), node)}
              />
              {node.supports.map((ref) => (
                <button
                  key={ref}
                  className="text-link block"
                  onClick={() => {
                    const target = lookup(ref);
                    if (target) select(target);
                    else openOwner(ref);
                  }}
                >
                  {lookup(ref)?.name ?? ref}
                </button>
              ))}
            </section>
          )}
          {outgoing.map((link) => (
            <section key={link.id}>
              <h3>{relationNames[link.relation]}</h3>
              <button
                className="text-link"
                onClick={() => {
                  const n = lookup(link.target);
                  if (n) select(n);
                }}
              >
                {lookup(link.target)?.name ?? link.target}
              </button>
              {link.rationale && <p>{link.rationale}</p>}
              <RelationOrigin reviewed={link.reviewed} />
            </section>
          ))}
          {incoming.length > 0 && (
            <section>
              <h3>Bejövő kapcsolatok</h3>
              <RelationOrigin />
              {incoming.map((link) => (
                <button
                  key={link.id}
                  className="text-link block"
                  onClick={() => {
                    const n = lookup(link.source);
                    if (n) select(n);
                  }}
                >
                  {link.relation === "requires"
                    ? "Erre épít: "
                    : link.relation === "progressesTo"
                      ? "Korábbi fejlődési lépés: "
                      : "Kapcsolódik: "}
                  {lookup(link.source)?.name ?? link.source}
                </button>
              ))}
            </section>
          )}
          <section>
            <h3>Ajánlott elhelyezés</h3>
            <p>{placementText(node, data)}</p>
            {data.graph.placements.some(
              (p) => p.outcome === node.reference,
            ) && (
              <p className="text-xs muted">
                Az elhelyezés eredete nincs külön rögzítve. A szakaszbesorolás
                nem előfeltétel.
              </p>
            )}
          </section>
          <section>
            <h3>Fogalmi kapcsolatok</h3>
            {data.conceptRelations
              .filter((l) => l.source === node.reference)
              .map((l, i) => (
                <div key={i}>
                  <span>{relationNames[l.relation]}: </span>
                  <button
                    className="text-link"
                    onClick={() => {
                      const target = lookup(l.target);
                      if (target) select(target);
                    }}
                  >
                    {lookup(l.target)?.name ?? l.target}
                  </button>
                  <Provenance
                    compact
                    entity={entityFor(document, node.owner)}
                    field={l.relation}
                  />
                </div>
              ))}
            {(entityFor(document, node.owner)?.concepts ?? []).map(
              (id: string) => (
                <div key={id}>
                  <button
                    className="text-link"
                    onClick={() => {
                      const target = lookup("concept/" + id);
                      if (target) select(target);
                    }}
                  >
                    {lookup("concept/" + id)?.name ?? id}
                  </button>
                  <small>
                    {" "}
                    · A kapcsolódó tartalom fogalma, nem közvetlen célkapcsolat.
                  </small>
                  <Provenance
                    compact
                    entity={entityFor(document, node.owner)}
                    field="concepts"
                  />
                </div>
              ),
            )}
          </section>
          <section>
            <h3>MyBPS modultervező</h3>
            <Button
              type="button"
              className="h-auto max-w-full whitespace-normal text-left"
              variant="outline"
              disabled
            >
              Modul tervezése ebből · később
            </Button>
            <p className="text-xs muted">Az átjárás még nincs bekötve.</p>
          </section>
          {editing && (
            <section>
              <Button
                variant={"outline"}
                size={"sm"}
                onClick={() => {
                  setGraph(structuredClone(data.graph));
                  setEditingLinks(!editingLinks);
                }}
              >
                Szakasz és kapcsolatok szerkesztése
              </Button>
            </section>
          )}
          {editing && editingLinks && (
            <div className="graph-form">
              <h3>Kapcsolatok</h3>
              <p className="text-xs muted">
                A szükséges előfeltétel a kijelölt elemből a korábbi tudásra
                mutat.
              </p>
              {graph.relations
                .filter((l) => l.source === node.reference)
                .map((link, i) => (
                  <LinkForm
                    key={link.id ?? i}
                    link={link}
                    nodes={data.nodes.filter(
                      (n) =>
                        n.reference !== node.reference &&
                        (link.relation !== "usesConcept" ||
                          n.type === "concept") &&
                        (link.relation !== "progressesTo" ||
                          n.type === "outcome"),
                    )}
                    change={(next) =>
                      setGraph({
                        ...graph,
                        relations: graph.relations.map((l) =>
                          l === link ? next : l,
                        ),
                      })
                    }
                    remove={() =>
                      setGraph({
                        ...graph,
                        relations: graph.relations.filter((l) => l !== link),
                      })
                    }
                  />
                ))}
              <Button
                variant={"outline"}
                size={"sm"}
                onClick={() =>
                  setGraph({
                    ...graph,
                    relations: [
                      ...graph.relations,
                      {
                        source: node.reference,
                        target: "",
                        relation: "requires",
                        rationale: "",
                        reviewed: false,
                      },
                    ],
                  })
                }
              >
                Kapcsolat felvétele
              </Button>
              {node.type === "outcome" && (
                <>
                  <h3 className="mt-6">Időbeli elhelyezés</h3>
                  {graph.placements
                    .filter((p) => p.outcome === node.reference)
                    .map((p, i) => (
                      <PlacementForm
                        key={p.id ?? i}
                        value={p}
                        data={data}
                        change={(v) =>
                          setGraph({
                            ...graph,
                            placements: graph.placements.map((old) =>
                              old === p ? v : old,
                            ),
                          })
                        }
                        remove={() =>
                          setGraph({
                            ...graph,
                            placements: graph.placements.filter(
                              (old) => old !== p,
                            ),
                          })
                        }
                      />
                    ))}
                  <Button
                    variant={"outline"}
                    size={"sm"}
                    onClick={() =>
                      setGraph({
                        ...graph,
                        placements: [
                          ...graph.placements,
                          {
                            outcome: node.reference,
                            yearGroups: [],
                            depth: "introduce",
                            rationale: "",
                          },
                        ],
                      })
                    }
                  >
                    Elhelyezés felvétele
                  </Button>
                </>
              )}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <p className="text-xs muted mt-4">
                Mentés után nyilvános, a meglévő belső részek korlátozásával.
              </p>
              <Button
                variant={"default"}
                size={"sm"}
                disabled={busy}
                onClick={() => void save()}
              >
                {busy ? "Mentés…" : "Háló mentése"}
              </Button>
            </div>
          )}
        </>
      )}
    </InspectorPanel>
  );
}
function LinkForm({
  link,
  nodes,
  change,
  remove,
}: {
  link: Link;
  nodes: Node[];
  change: (v: Link) => void;
  remove: () => void;
}) {
  return (
    <fieldset className="connection-editor">
      <legend>Tanulási kapcsolat</legend>
      <Field className="field">
        <span>Kapcsolat jelentése</span>
        <Select
          aria-label="Kapcsolat jelentése"
          value={link.relation}
          onChange={(e) => change({ ...link, relation: e.target.value })}
        >
          {Object.entries(relationNames)
            .filter(
              ([k]) =>
                !["related", "broader"].includes(k) &&
                (link.source.includes("#") ||
                  !["usesConcept", "progressesTo"].includes(k)),
            )
            .map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
        </Select>
      </Field>
      <Field className="field">
        <span>Kapcsolódó eredmény vagy fogalom</span>
        <Select
          aria-label="Kapcsolódó eredmény vagy fogalom"
          value={link.target}
          onChange={(e) => change({ ...link, target: e.target.value })}
        >
          <option value="">Válassz…</option>
          {nodes.map((n) => (
            <option key={n.reference} value={n.reference}>
              {n.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field className="field">
        <span>Miért kapcsolódik?</span>
        <Textarea
          aria-label="Miért kapcsolódik?"
          rows={2}
          value={link.rationale ?? ""}
          onChange={(e) => change({ ...link, rationale: e.target.value })}
        />
      </Field>
      <Field className="check">
        <Input
          type="checkbox"
          checked={link.reviewed ?? false}
          onChange={(e) => change({ ...link, reviewed: e.target.checked })}
        />
        Ellenőriztem ezt a kapcsolatot
      </Field>
      <button className="text-link" onClick={remove}>
        Kapcsolat eltávolítása
      </button>
    </fieldset>
  );
}
function PlacementForm({
  value,
  data,
  change,
  remove,
}: {
  value: Placement;
  data: MapData;
  change: (v: Placement) => void;
  remove: () => void;
}) {
  return (
    <fieldset className="connection-editor">
      <legend>Ajánlott elhelyezés</legend>
      <Field className="field">
        <span>Pedagógiai szakasz</span>
        <Select
          value={value.stage ?? ""}
          onChange={(e) => change({ ...value, stage: e.target.value || null })}
        >
          <option value="">Nincs szakaszhoz kötve</option>
          {Object.entries(data.stages).map(([key, s]) => (
            <option key={key} value={key}>
              {s.name} · {s.yearGroups.join(", ")}. évfolyam
            </option>
          ))}
        </Select>
      </Field>
      <Field className="field">
        <span>Évfolyamok (vesszővel)</span>
        <Input
          aria-label="Évfolyamok (vesszővel)"
          value={value.yearGroups.join(", ")}
          onChange={(e) =>
            change({
              ...value,
              yearGroups: e.target.value
                .split(",")
                .map((v) => v.trim())
                .filter(Boolean)
                .map(Number),
            })
          }
        />
      </Field>
      <Field className="field">
        <span>Tanulási mélység</span>
        <Select
          value={value.depth}
          onChange={(e) => change({ ...value, depth: e.target.value })}
        >
          {Object.entries(depths).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </Select>
      </Field>
      <Field className="field">
        <span>Indoklás</span>
        <Textarea
          rows={2}
          value={value.rationale ?? ""}
          onChange={(e) => change({ ...value, rationale: e.target.value })}
        />
      </Field>
      <button className="text-link" onClick={remove}>
        Elhelyezés eltávolítása
      </button>
    </fieldset>
  );
}
