import { useState } from "react";
import {
  Input,
  Select,
  Field,
  PageHeader,
  TableScrollArea,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@bps/ui/react";
import terminology from "./glossary.generated.json";

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
export function Glossary() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState("");
  const terms = terminology.terms.filter(
    (term) =>
      (!group || term.group === group) &&
      normalize(
        [term.hu, term.en, term.id, term.definition, term.note].join(" "),
      ).includes(normalize(query)),
  );
  return (
    <section aria-label="Fogalomtár és adatmodell">
      <PageHeader
        title="Fogalomtár és adatmodell"
        subtitle="Magyar–angol terminológia a kurikulum sémájából. A sémában megengedett kapcsolat és a kurikulumban ténylegesen rögzített kapcsolat két külön dolog."
      />
      <a href="#glossary-model" className="text-link">
        Ugrás az adatmodellhez ↓
      </a>
      <p className="muted">
        A tartalmi definíciók a séma magyar magyarázataiból származnak. A
        tanulási kapcsolatokhoz és elhelyezésekhez külön szerkesztett
        jelentésmagyarázat tartozik. Ez a nézet nem állítja, hogy az adatbázis
        minden tanulási útja már elkészült.
      </p>
      <div className="grid gap-4 my-6 sm:grid-cols-2">
        <Field>
          <span>Magyar vagy angol kifejezés</span>
          <Input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Például: szál, thread, requires…"
          />
        </Field>
        <Field>
          <span>Fogalomcsoport</span>
          <Select
            value={group}
            onChange={(event) => setGroup(event.target.value)}
          >
            <option value="">Minden csoport</option>
            {[...new Set(terminology.terms.map((term) => term.group))].map(
              (value) => (
                <option key={value}>{value}</option>
              ),
            )}
          </Select>
        </Field>
      </div>
      <p role="status" className="muted">
        {terms.length} fogalom
      </p>
      <dl>
        {terms.map((term) => (
          <div key={term.id} id={"term-" + term.id} className="border-b py-5">
            <dt>
              <strong>{term.hu}</strong>{" "}
              <span className="muted">/ {term.en}</span>{" "}
              <code className="text-xs">{term.id}</code>
            </dt>
            <dd className="mt-2">
              <p>{term.definition}</p>
              {term.note && (
                <p className="mt-2 text-sm">
                  <strong>Értelmezés a jelenlegi rendszerben:</strong>{" "}
                  {term.note}
                </p>
              )}
              <details className="mt-3 text-sm muted">
                <summary>Sémahely és eredet</summary>
                <p className="break-all">{term.source}</p>
                <p>
                  {term.source.startsWith("content")
                    ? "A magyar név és definíció a séma x-hu mezőiből származik, ahol rendelkezésre áll. Az angol megnevezés terminológiai megfeleltetés, nem CASE- vagy Oak-kompatibilitási állítás."
                    : "A típus és megengedett értékei a tanulási háló sémájából származnak. A magyar–angol név és jelentésmagyarázat szerkesztett dokumentáció."}
                </p>
              </details>
            </dd>
          </div>
        ))}
      </dl>
      {!terms.length && <p>Nincs ilyen kifejezés a fogalomtárban.</p>}
      <section className="mt-10" aria-labelledby="glossary-model">
        <h2 id="glossary-model">A tanulási szerkezet áttekintése</h2>
        <p className="muted">
          Fogalmi adatmodell. A részletes Django-táblák, mezők és korlátozások
          fejlesztői dokumentációban szerepelnek.
        </p>
        <TableScrollArea label="A tanulási adatmodell kapcsolatai">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kiindulás</TableHead>
                <TableHead>Kapcsolat és irány</TableHead>
                <TableHead>Célpont</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {[
                [
                  "Kurikulum / Curriculum",
                  "Pilléreket fog össze; egy pillér alá további pillérek tartozhatnak.",
                  "Pillér / Strand",
                ],
                [
                  "Tanulási ív / Programme",
                  "Modulok rendezett sorozata.",
                  "Modul / Unit → Foglalkozás / Lesson",
                ],
                [
                  "Tanulási szál / Thread",
                  "Évfolyamokon és modulokon át vezető fogalmi fejlődést ír le.",
                  "A szál rögzített progression tartalma",
                ],
                [
                  "Tanulási eredmény / Learning outcome",
                  "placement: egy vagy több időbeli elhelyezés, tanulási mélységgel.",
                  "Szakasz / Stage és/vagy évfolyam / Year group",
                ],
                [
                  "A tanulási eredmény",
                  "requires → A megtanulásához B szükséges.",
                  "B tanulási eredmény",
                ],
                [
                  "A tanulási eredmény",
                  "progressesTo → A-ból B felé vezető fejlődési lépés.",
                  "B tanulási eredmény",
                ],
                [
                  "Tanulási eredmény",
                  "usesConcept → fogalmat használ.",
                  "Fogalom / Concept",
                ],
                [
                  "Tanulási eredmény",
                  "supports → hozzájárul egy másik célhoz.",
                  "Másik tanulási eredmény",
                ],
                [
                  "Fogalom / Concept",
                  "broader → tágabb fogalom; related → kapcsolódó fogalom.",
                  "Másik fogalom / Concept",
                ],
              ].map(([source, meaning, target]) => (
                <TableRow key={source + meaning}>
                  <TableCell>{source}</TableCell>
                  <TableCell>{meaning}</TableCell>
                  <TableCell>{target}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScrollArea>
        <p className="mt-4">
          Különösen fontos: a <strong>Programme</strong>, a{" "}
          <strong>Thread</strong> és az explicit{" "}
          <strong>LearningRelation</strong> három eltérő szerkezet. Egy
          modulsorozatból vagy közös fogalomból nem következtetünk automatikusan
          előfeltételre.
        </p>
      </section>
      <details className="mt-8">
        <summary>Forrássémák</summary>
        {terminology.sources.map((source) => (
          <div key={source.key} className="my-3">
            <p>{source.title}</p>
            <code className="text-xs break-all">{source.id}</code>
          </div>
        ))}
        <p>
          A fogalomtár generált kivonat. A frontend ellenőrzése és buildje
          jelzi, ha a sémához képest elavult. A séma lehetséges szerkezetet ír
          le, nem tartalmi teljességet.
        </p>
      </details>
    </section>
  );
}
