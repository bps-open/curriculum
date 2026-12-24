import { Badge, Button, Card, PageHeader } from "@bps/ui/react";
import Markdown from "./ScopedMarkdown";
import { Provenance } from "./OriginLabels";
import type { Summary } from "./api";
import type { MapData } from "./model";
import type { Document } from "./workflow-model";
import { moduleStats } from "./workflow-model";
import { orderedStages } from "./learning-structure";
import { moduleGroups, moduleYears } from "./module-sequence-model";
import { type Entry, threadHighlights } from "./directory-model";

export function CurriculumCatalog({
  catalog,
  choose,
}: {
  catalog: Summary[];
  choose: (code: string) => void;
}) {
  return (
    <>
      <PageHeader
        title="Válassz tantárgyat"
        subtitle="Tantárgy → évfolyam → modulvázak. A modulokból a célok, fogalmak és előfeltételek is elérhetők."
      />
      <div className="directory-cards">
        {catalog.map((subject) => (
          <Card key={subject.code}>
            <h2>{subject.name}</h2>
            <p>{subject.subtitle}</p>
            <Button
              type="button"
              variant="outline"
              onClick={() => choose(subject.code)}
            >
              {subject.name} modulvázai
            </Button>
          </Card>
        ))}
      </div>
      {!catalog.length && <p>Még nincs elérhető kurikulum.</p>}
    </>
  );
}

export function ModuleSequence({
  doc,
  data,
  entries,
  search,
  change,
  open,
}: {
  doc: Document;
  data: MapData;
  entries: Entry[];
  search: string;
  change: (patch: Record<string, string>) => void;
  open: (ref: string) => void;
}) {
  const params = new URLSearchParams(search);
  const year = params.get("dy") || "";
  const stage = params.get("ds") || "";
  const selectedThread = params.get("dthread") || "";
  const threads = doc.entities.filter((e) => e.type === "thread");
  const members = selectedThread
    ? threadHighlights(doc, selectedThread)
    : new Set<string>();
  const stages = orderedStages(data);
  const years = moduleYears(doc, data).filter(
    (y) =>
      !stage ||
      stage.split(",").some((s) => data.stages[s]?.yearGroups.includes(y)),
  );
  const groups = moduleGroups(doc, entries, year, years);
  const patch = (p: Record<string, string>) =>
    change({ dpage: "", dselected: "", ...p });
  return (
    <>
      <div className="directory-filters" aria-label="Modulok szakasza">
        <span>Szakasz</span>
        <Button
          type="button"
          variant={!stage ? "default" : "outline"}
          aria-pressed={!stage}
          onClick={() => patch({ ds: "", stage: "", year: "", dy: "" })}
        >
          Minden szakasz
        </Button>
        {stages.map(([id, s]) => (
          <Button
            key={id}
            type="button"
            size="sm"
            title={s.name}
            aria-label={`${s.yearGroups.join("–")}. · ${s.name}`}
            variant={stage === id ? "default" : "outline"}
            aria-pressed={stage === id}
            onClick={() => patch({ ds: id, stage: "", year: "", dy: "" })}
          >
            {s.yearGroups.join("–")}.
          </Button>
        ))}
      </div>
      <div className="directory-filters" aria-label="Modulok évfolyama">
        <span>Évfolyam</span>
        <Button
          type="button"
          variant={!year ? "default" : "outline"}
          aria-pressed={!year}
          onClick={() => patch({ dy: "" })}
        >
          Minden évfolyam
        </Button>
        {years.map((y) => (
          <Button
            key={y}
            type="button"
            size="sm"
            aria-label={`${y}. évfolyam`}
            variant={year === String(y) ? "default" : "outline"}
            aria-pressed={year === String(y)}
            onClick={() => patch({ dy: String(y) })}
          >
            {y}.
          </Button>
        ))}
        <Button
          type="button"
          variant={year === "unassigned" ? "default" : "outline"}
          aria-pressed={year === "unassigned"}
          onClick={() => patch({ dy: "unassigned" })}
        >
          Évfolyam nélkül
        </Button>
      </div>
      <details className="section">
        <summary>
          Tanulási szál kiemelése
          {selectedThread
            ? ": " +
              (threads.find((e) => e.id === selectedThread)?.name ??
                selectedThread)
            : ""}
        </summary>
        <div className="directory-filters">
          <Button
            type="button"
            variant={!selectedThread ? "default" : "outline"}
            onClick={() => patch({ dthread: "" })}
          >
            Nincs kiemelés
          </Button>
          {threads.map((e) => (
            <Button
              type="button"
              key={e.id}
              aria-pressed={selectedThread === e.id}
              variant={selectedThread === e.id ? "default" : "outline"}
              onClick={() => patch({ dthread: e.id })}
            >
              {e.name}
            </Button>
          ))}
        </div>
        <p className="muted">
          {threads.length
            ? "A kiemelés csak a modulok rögzített szálhivatkozásait mutatja; a többi modul is látható marad. A közös szál nem előfeltétel."
            : "Ehhez a tantárgyhoz még nincs rögzített tanulási szál."}
        </p>
      </details>
      {selectedThread && (
        <p role="status">
          {entries.filter((e) => members.has(e.id)).length} modul kapcsolódik a
          kijelölt szálhoz a jelenlegi szűrésben.
        </p>
      )}
      {groups.map((group) => (
        <section
          key={group.year}
          className="module-year"
          aria-label={
            group.year
              ? `${group.year}. évfolyam modulvázai`
              : "Évfolyamhoz még nem rendelt modulvázak"
          }
        >
          <h2>
            {group.year
              ? `${group.year}. évfolyam modulvázai`
              : "Évfolyamhoz még nem rendelt modulvázak"}
          </h2>
          {group.blocks.map((block) => (
            <div key={block.id}>
              {block.name && <h3>{block.name}</h3>}
              <div className="directory-cards">
                {block.modules.map((entry) => {
                  const e = entry.entity!;
                  const stats = moduleStats(e, doc);
                  return (
                    <Card
                      key={entry.id}
                      className={
                        members.has(entry.id) ? "directory-highlight" : ""
                      }
                    >
                      <h4>{entry.name}</h4>
                      <div className="directory-filters">
                        {e.term && <Badge>{e.term}. trimeszter</Badge>}
                        <Badge>{stats.slots} foglalkozáshely</Badge>
                        {e.status === "archived" && <Badge>Archív</Badge>}
                        {members.has(entry.id) && (
                          <Badge>A kijelölt szál része</Badge>
                        )}
                      </div>
                      <div className="module-summary">
                        <Markdown>
                          {entry.body || "Összefoglaló még nincs rögzítve."}
                        </Markdown>
                      </div>
                      <Provenance
                        compact
                        entity={e}
                        field={e.summary ? "summary" : "description"}
                      />
                      {e.duration?.text && (
                        <p className="muted">{e.duration.text}</p>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        aria-label={`Modul megnyitása: ${entry.name}`}
                        onClick={() => open(entry.id)}
                      >
                        Modul megnyitása
                      </Button>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
          {!group.blocks.length && (
            <p className="empty">
              A jelenlegi feltételekkel nincs ide sorolt modulváz.
            </p>
          )}
        </section>
      ))}
      {!groups.length && (
        <p className="empty">
          Nincs találat ezekkel a feltételekkel. Módosítsd az évfolyamot vagy a
          szűrést.
        </p>
      )}
      <p className="muted mt-4">
        A több évfolyamhoz rendelt modulterv minden érintett évfolyamnál
        megjelenik. A sorrend a rögzített éves modulsorozatból származik; azon
        kívül trimeszter, majd név szerint rendezünk. A MyBPS-ben konkrét modul
        indítása későbbi integráció.
      </p>
    </>
  );
}
