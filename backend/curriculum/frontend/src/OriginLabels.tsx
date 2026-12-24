import { originOf } from "./provenance";
import type { Entity } from "./workflow-model";

const fieldNames: Record<string, string> = {
  body: "Szöveg",
  summary: "Összefoglaló",
  description: "Leírás",
  name: "Név",
  outcomes: "Pillércélok",
  stageOutcomes: "Szakaszcélok",
  learningOutcomes: "Modulcélok",
  concepts: "Fogalomkapcsolatok",
  rulerSkills: "RULER-készségek",
  tools: "Eszközök",
  threads: "Tanulási szálak",
  related: "Kapcsolódó fogalmak",
  broader: "Tágabb fogalom",
  priorKnowledge: "Előzetes tudás",
  strands: "Pillérbesorolás",
};
const fieldName = (key: string) => fieldNames[key] ?? key;

export function Provenance({
  entity,
  field,
  compact = false,
}: {
  entity?: Entity;
  field?: string;
  compact?: boolean;
}) {
  const origin = originOf(entity, field);
  // Repeated cards keep the content readable; full source details live on the item.
  if (compact) {
    const documentedAiSummary =
      field === "summary" &&
      entity?.provenance?.note?.includes("rövid nyilvános leírást AI írta");
    return documentedAiSummary ? (
      <span className="text-xs muted">AI-val írt összefoglaló</span>
    ) : null;
  }
  return (
    <details className="provenance">
      <summary className="text-xs muted">
        Forrás és szerkesztési előzmények
      </summary>
      <p className="text-xs">
        {origin.source || "Nincs megadott forráshivatkozás."}
      </p>
      <p className="text-xs muted">
        {field ? `${fieldName(field)}. ` : ""}A rekordjelölés nem mezőnkénti
        szerzőségi bizonyíték. A forrásegyezés hiánya nem jelent AI-tartalmat.
      </p>
      <p className="text-xs">{origin.label}</p>
      {entity?.provenance?.unreviewedFields?.length > 0 && (
        <p className="text-xs">
          Még átnézendő mezők:{" "}
          {entity?.provenance?.unreviewedFields.map(fieldName).join(", ")}.
        </p>
      )}
      {entity?.provenance?.note && (
        <p className="text-xs">{entity.provenance.note}</p>
      )}
      {entity?.["x-bps-sourceAudit"]?.note && (
        <p className="text-xs">{entity?.["x-bps-sourceAudit"]?.note}</p>
      )}
    </details>
  );
}

export function RelationOrigin({ reviewed }: { reviewed?: boolean }) {
  return (
    <details className="relation-origin text-xs">
      <summary>Kapcsolat adatai</summary>
      <p>
        Kapcsolat eredete nincs rögzítve ·{" "}
        {reviewed ? "átnézett" : "átnézés nincs igazolva"}. Az átnézés nem
        jelent emberi vagy Craft-eredetet.
      </p>
    </details>
  );
}
