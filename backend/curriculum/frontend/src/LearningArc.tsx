import { useState } from "react";
import { ViewHeader } from "./ViewHeader";
import { Badge, Button, Field, Input, Select } from "@bps/ui/react";
import Markdown from "./ScopedMarkdown";
import {
  depths,
  nodeStages,
  outcomeKinds,
  type MapData,
  type Node,
} from "./model";
import {
  conceptUses,
  orderedStages,
  realThreadMembers,
  scopedLearningNodes,
  stageNodes,
} from "./learning-structure";
import { entityFor, outcomeField } from "./provenance";
import { Provenance, RelationOrigin } from "./OriginLabels";
import type { Document } from "./workflow-model";

export const learningViews = [
  "learning-arc",
  "progression",
  "concepts",
  "prerequisites",
];
type Props = {
  data: MapData;
  doc: Document;
  pillar: string;
  stage: string;
  year: string;
  view: string;
  selected?: Node;
  editing: boolean;
  select: (n: Node) => void;
  go: (view: string, changes?: Record<string, string>) => void;
  create: () => void;
};

function NodeList({
  nodes,
  data,
  doc,
  select,
  selected,
  highlight,
}: {
  nodes: Node[];
  data: MapData;
  doc: Document;
  select: Props["select"];
  selected?: Node;
  highlight?: Set<string>;
}) {
  const [limit, setLimit] = useState(15);
  return (
    <div className="arc-node-list">
      {nodes.slice(0, limit).map((n) => (
        <Button
          type="button"
          variant="outline"
          key={n.reference}
          className={`arc-goal rounded-lg font-normal ${selected?.reference === n.reference ? "arc-selected" : ""} ${highlight?.has(n.owner) ? "arc-highlight" : ""}`}
          aria-pressed={selected?.reference === n.reference}
          onClick={() => select(n)}
        >
          <span className="eyebrow">
            {n.type === "concept"
              ? "Fogalom"
              : (outcomeKinds[n.kind ?? ""] ?? "Tanulási eredmény")}
          </span>
          <strong>{n.name}</strong>
          <Provenance
            compact
            entity={entityFor(doc, n.owner)}
            field={
              n.type === "outcome"
                ? outcomeField(entityFor(doc, n.owner), n)
                : "name"
            }
          />
          {n.type === "outcome" && !n.stage && n.years.length > 0 && (
            <small>
              Évfolyam/programme alapján csoportosítva; nem új
              szakasz-hozzárendelés.
            </small>
          )}
          {highlight?.has(n.owner) && (
            <>
              <small>Tanulásiszál-hivatkozás eredete:</small>
              <Provenance
                compact
                entity={entityFor(doc, n.owner)}
                field="threads"
              />
            </>
          )}
          {data.graph.placements
            .filter((p) => p.outcome === n.reference)
            .map((p, i) => (
              <small key={i}>
                {depths[p.depth] ?? p.depth} · az elhelyezés eredete külön nincs
                jelölve
              </small>
            ))}
        </Button>
      ))}
      {nodes.length > limit && (
        <Button
          type="button"
          variant="outline"
          onClick={() => setLimit(limit + 30)}
        >
          További {Math.min(30, nodes.length - limit)} eredmény
        </Button>
      )}
    </div>
  );
}

export function LearningArc(props: Props) {
  const {
    data,
    doc,
    pillar,
    stage,
    year,
    view,
    selected,
    editing,
    select,
    go,
  } = props;
  const [query, setQuery] = useState("");
  const [teaching, setTeaching] = useState(false);
  const [thread, setThread] = useState("");
  const scope = scopedLearningNodes(data, pillar, teaching);
  const nodes = scope.filter((n) =>
    n.name.toLocaleLowerCase("hu").includes(query.toLocaleLowerCase("hu")),
  );
  const stages = orderedStages(data);
  const focus = stages.findIndex(([id]) => id === stage);
  const visible =
    focus < 0 ? stages : stages.slice(Math.max(0, focus - 1), focus + 2);
  const threads = doc.entities.filter((e) => e.type === "thread");
  const highlighted = thread ? realThreadMembers(doc, thread) : undefined;
  const lookup = (ref: string) => data.nodes.find((n) => n.reference === ref);
  const choose = (ref: string) => {
    const n = lookup(ref);
    if (n) select(n);
  };
  const selectedEntity = selected && entityFor(doc, selected.owner);
  const links = selected
    ? data.graph.relations.filter(
        (l) =>
          l.source === selected.reference || l.target === selected.reference,
      )
    : [];
  const target = (ref: string) => {
    const n = lookup(ref);
    return (
      <Button
        type="button"
        className="h-auto max-w-full whitespace-normal text-left justify-start"
        variant="link"
        onClick={() => choose(ref)}
      >
        {n?.name ?? ref}{" "}
        {n && (
          <small>
            · {nodeStages(n, data).join(" / ") || "Szakasz nincs megadva"}
          </small>
        )}
      </Button>
    );
  };
  const isConcepts = view === "concepts";
  const isPrerequisites = view === "prerequisites";
  return (
    <div className="learning-workspace">
      <ViewHeader
        title={
          isConcepts
            ? "Fogalmak a szakaszok között"
            : isPrerequisites
              ? "Mire épül, hová vezet?"
              : "Tanulási ív"
        }
        overline={
          data.pillars.find((p) => p.id === pillar)?.name ??
          "A teljes kurikulum"
        }
        subtitle="A célokat, fogalmakat és előfeltételeket követheted; a szakaszok ajánlott elhelyezést jelölnek."
        actions={
          editing && (
            <Button
              type="button"
              className="h-auto max-w-full whitespace-normal text-left"
              onClick={() =>
                isConcepts
                  ? props.create()
                  : go("goals", {
                      stage: data.stages[stage] ? stage : "",
                      year,
                    })
              }
            >
              {isConcepts
                ? "Új fogalom"
                : "Pillér- és szakaszcélok szerkesztése"}
            </Button>
          )
        }
      />
      <details className="origin-legend">
        <summary>Honnan származik a tartalom és a kapcsolat?</summary>
        <p>
          A Craft-forrás megjelölése, az emberi/AI szerzőség és az átnézés külön
          adatok. A rekordjelölés nem igazolja minden mező eredetét. A gépi
          kitöltés AI vagy konverter eredménye is lehet. A hiányzó eredetadatot
          nem tekintjük emberi tartalomnak.
        </p>
        <p>
          A nézet nem generál célokat, előfeltételeket vagy fejlődési
          kapcsolatokat.
        </p>
      </details>
      <nav className="arc-stages" aria-label="Tanulási ív szakaszai">
        <Button
          type="button"
          variant={stage ? "outline" : "default"}
          onClick={() => go(view, { stage: "", year: "" })}
        >
          Minden szakasz
        </Button>
        {stages.map(([id, s]) => (
          <Button
            type="button"
            key={id}
            variant={stage === id ? "default" : "outline"}
            aria-pressed={stage === id}
            onClick={() => go(view, { stage: id, year: "" })}
          >
            {s.yearGroups.join("–")}.<span className="sr-only"> {s.name}</span>
          </Button>
        ))}
        <Button
          type="button"
          variant={stage === "unassigned" ? "default" : "outline"}
          onClick={() => go(view, { stage: "unassigned", year: "" })}
        >
          Még nincs szakasza
        </Button>
      </nav>
      <div className="arc-controls">
        <Field>
          Szűrés név szerint
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Eredmény vagy fogalom…"
          />
        </Field>
        {!isConcepts && !isPrerequisites && (
          <Field>
            Tanulási szál kiemelése
            <Select value={thread} onChange={(e) => setThread(e.target.value)}>
              <option value="">Nincs kiemelés</option>
              {threads.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {!isConcepts && (
          <Field className="check">
            <Input
              type="checkbox"
              checked={teaching}
              onChange={(e) => setTeaching(e.target.checked)}
            />
            Modul- és foglalkozáscélok is
          </Field>
        )}
      </div>
      {thread && (
        <p className="muted text-sm">
          A kiemelés a tartalmak rögzített tanulásiszál-hivatkozásait követi, és
          nem rejt el más célokat. Nem jelent előfeltételt.
        </p>
      )}
      {selected && !scope.some((n) => n.reference === selected.reference) && (
        <p role="status" className="notice">
          A megnyitott kapcsolat másik területre vagy tanítási célhoz vezet:{" "}
          {selected.name}. A jobb oldali kapcsolati panelen bejárható; a bal
          oldali munkanézet megmaradt.
        </p>
      )}
      {isConcepts ? (
        <>
          {selected?.type === "concept" && (
            <section className="section">
              <h2>{selected.name}</h2>
              <Provenance
                entity={selectedEntity}
                field={selectedEntity?.body ? "body" : "summary"}
              />
              <Markdown>
                {selectedEntity?.body ||
                  selectedEntity?.summary ||
                  "Még nincs megadott fogalommagyarázat."}
              </Markdown>
              <h3>Fogalmi összefüggések</h3>
              {data.conceptRelations
                .filter((l) => l.source === selected.reference)
                .map((l, i) => (
                  <div key={i}>
                    {l.relation === "broader"
                      ? "Tágabb fogalom"
                      : "Kapcsolódó fogalom"}
                    : {target(l.target)}
                    <Provenance
                      compact
                      entity={selectedEntity}
                      field={l.relation}
                    />
                  </div>
                ))}
              <h3>Használat a tanulási eredményeknél</h3>
              {conceptUses(data, doc, selected.reference).map(
                ({ node, direct }) => (
                  <div className="section" key={node.reference}>
                    {target(node.reference)}
                    <p className="text-xs muted">
                      {direct
                        ? "Közvetlen eredmény → fogalom kapcsolat."
                        : "A célhoz tartozó tartalom fogalomlistája; nem közvetlen célkapcsolat."}
                    </p>
                    {direct ? (
                      <RelationOrigin />
                    ) : (
                      <Provenance
                        compact
                        entity={entityFor(doc, node.owner)}
                        field="concepts"
                      />
                    )}
                    {data.graph.placements
                      .filter((p) => p.outcome === node.reference)
                      .map((p, i) => (
                        <Badge key={i} variant="outline">
                          {p.stage} · {depths[p.depth]}
                        </Badge>
                      ))}
                  </div>
                ),
              )}
              {!conceptUses(data, doc, selected.reference).length && (
                <p>
                  Még nincs rögzített használati kapcsolat. Nem következtetünk
                  rá kulcsszavakból.
                </p>
              )}
            </section>
          )}
          <NodeList
            key={pillar + query}
            nodes={nodes.filter((n) => n.type === "concept")}
            {...{ data, doc, select, selected }}
          />
          {!nodes.some((n) => n.type === "concept") && (
            <p>Nincs ilyen fogalom ezen a területen.</p>
          )}
        </>
      ) : isPrerequisites ? (
        <>
          {!selected && (
            <p>
              Válassz egy eredményt: a szükséges alapok és a fejlődési folytatás
              külön kapcsolatok.
            </p>
          )}
          {selected && (
            <section className="section">
              <h2>{selected.name}</h2>
              <Provenance
                entity={selectedEntity}
                field={outcomeField(selectedEntity, selected)}
              />
              {!links.length && (
                <p>
                  Még nincs rögzített előfeltétel vagy fejlődési kapcsolat. Ez
                  nem azt jelenti, hogy nincs szükség előzetes tudásra.
                </p>
              )}
              {links.map((l, i) => (
                <div className="section" key={i}>
                  <h3>
                    {l.source === selected.reference
                      ? ({
                          requires: "Szükséges alap",
                          recommended: "Ajánlott alap",
                          progressesTo: "Következő fejlődési lépés",
                          usesConcept: "Használt fogalom",
                        }[l.relation] ?? l.relation)
                      : l.relation === "requires"
                        ? "Ez épít a kiválasztott tudásra"
                        : l.relation === "progressesTo"
                          ? "Korábbi fejlődési lépés"
                          : "Bejövő kapcsolat"}
                  </h3>
                  {target(
                    l.source === selected.reference ? l.target : l.source,
                  )}
                  <RelationOrigin reviewed={l.reviewed} />
                  {l.rationale && <p>{l.rationale}</p>}
                </div>
              ))}
            </section>
          )}
          <NodeList
            key={pillar + query + teaching}
            nodes={nodes.filter((n) => n.type === "outcome")}
            {...{ data, doc, select, selected }}
          />
          <details className="section">
            <summary>
              Modulokhoz rögzített előzetes tudás · forrásszövegek
            </summary>
            <p className="muted text-sm">
              Ezek a megvalósításokhoz tartozó előismeretek, nem automatikusan
              létrehozott célközi előfeltételek.
            </p>
            {data.priorKnowledge
              .filter(
                (p) =>
                  !pillar ||
                  scopedLearningNodes(data, pillar, true).some(
                    (n) => n.owner === p.owner,
                  ),
              )
              .map((p) => (
                <section key={p.owner} className="section">
                  <h3>{p.name}</h3>
                  <Provenance
                    entity={entityFor(doc, p.owner)}
                    field="priorKnowledge"
                  />
                  <ul>
                    {p.items.map((item, i) => (
                      <li key={i}>{item.text ?? item.ref}</li>
                    ))}
                  </ul>
                </section>
              ))}
          </details>
        </>
      ) : (
        <>
          {stage !== "unassigned" && (
            <div className="arc-grid">
              {visible.map(([id, s]) => {
                const placed = stageNodes(
                  nodes,
                  data,
                  id,
                  id === stage ? year : "",
                );
                return (
                  <section
                    key={id}
                    aria-label={`${id} szakasz`}
                    className={id === stage ? "arc-focus-stage" : ""}
                  >
                    <h2>{s.yearGroups.join("–")}. szakasz</h2>
                    <p className="muted text-sm">
                      {s.name} · {placed.length} eredmény
                    </p>
                    <NodeList
                      key={pillar + query + id + teaching + year}
                      nodes={placed}
                      {...{ data, doc, select, selected }}
                      highlight={highlighted}
                    />
                    {!placed.length && (
                      <div className="empty arc-empty">
                        <p>Még nincs ide rendelt tanulási eredmény.</p>
                        {editing && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => go("goals", { stage: id, year: "" })}
                          >
                            Szakaszcélok felépítése
                          </Button>
                        )}
                      </div>
                    )}
                    {doc.entities
                      .filter(
                        (e) =>
                          e.type === "strand" && (!pillar || e.id === pillar),
                      )
                      .flatMap((e) =>
                        (e.stageOutcomes ?? [])
                          .filter((g: any) => g.stage === id && g.summary)
                          .map((g: any) => (
                            <details className="section" key={e.id}>
                              <summary>Miért itt? · {e.name}</summary>
                              <Provenance entity={e} field="stageOutcomes" />
                              <Markdown>{g.summary}</Markdown>
                            </details>
                          )),
                      )}
                  </section>
                );
              })}
            </div>
          )}
          <details
            className="section"
            open={stage === "unassigned"}
            key={stage === "unassigned" ? "unassigned" : "general"}
          >
            <summary>
              Szakaszhoz még nem rendelt célok (
              {
                nodes.filter(
                  (n) => n.type === "outcome" && !nodeStages(n, data).length,
                ).length
              }
              )
            </summary>
            <p className="muted text-sm">
              Ide tartoznak az általános pillércélok is. Nem helyezzük el őket
              automatikusan.
            </p>
            <NodeList
              key={pillar + query + teaching}
              nodes={nodes.filter(
                (n) => n.type === "outcome" && !nodeStages(n, data).length,
              )}
              {...{ data, doc, select, selected }}
            />
          </details>
        </>
      )}
      <section className="section module-handoff">
        <h2>Tanítási megvalósítás a MyBPS-ben</h2>
        <p>
          A kiválasztott tanulási eredményekből a meglévő MyBPS
          modultervezőjében lehet majd modult vagy modulvázat indítani.
        </p>
        <Button
          type="button"
          className="h-auto max-w-full whitespace-normal text-left"
          variant="outline"
          disabled
        >
          Átadás a MyBPS modultervezőnek · később
        </Button>
        <p className="text-xs muted">
          A bekötés még nem készült el; ez a gomb nem másol célokat és nem hoz
          létre meghirdetett modult.
        </p>
      </section>
    </div>
  );
}
