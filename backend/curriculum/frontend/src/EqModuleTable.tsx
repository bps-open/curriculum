import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableScrollArea,
} from "@bps/ui/react";
import { useEffect, useMemo } from "react";
import Markdown from "./ScopedMarkdown";
import { eqCurriculum, eqPillar } from "./eq-reader";
import { wikiLinks } from "./model";
import { linkTargets } from "./outcome-context";
import { base } from "./router";
import type { Document, Entity } from "./workflow-model";

export const eqTableView = "eq-tablazat";

type LessonSlot = string | { sessionLabel?: string; note?: string };

export function EqModuleTable({
  doc,
  fragment,
}: {
  doc: Document;
  fragment: string;
}) {
  const units = new Map<string, Entity>();
  const lessons = new Map<string, Entity>();
  for (const entity of doc.entities) {
    if (entity.status === "archived") continue;
    if (entity.type === "unit") units.set(entity.id, entity);
    if (entity.type === "lesson") lessons.set(entity.id, entity);
  }
  const years = Array.from({ length: 8 }, (_, index) => {
    const year = index + 1;
    const refs = doc.entities
      .filter(
        (entity) =>
          entity.type === "programme" &&
          entity.status !== "archived" &&
          entity.strands?.includes(eqPillar) &&
          entity.yearGroups?.includes(year) &&
          entity.yearGroups.every((value: number) => value >= 1 && value <= 8),
      )
      .flatMap((entity): string[] => entity.units ?? []);
    const modules = [...new Set(refs)].flatMap((id) => {
      const unit = units.get(id);
      return unit ? [unit] : [];
    });
    return { year, modules };
  });

  useEffect(() => {
    if (fragment) document.getElementById(fragment)?.scrollIntoView();
  }, [fragment]);

  const targets = useMemo(() => linkTargets(doc), [doc]);
  const linked = (text?: string) =>
    wikiLinks(
      text ?? "",
      (ref) =>
        base(eqCurriculum, true) +
        ref.split("#")[0] +
        "/" +
        (ref.includes("#") ? "#" + ref.split("#")[1] : ""),
      (ref) => targets.get(ref)?.title,
    );
  const editor = base(eqCurriculum, true);
  return (
    <section className="space-y-6">
      <h1>Érzelmi nevelés · 1–8. évfolyam</h1>
      <p>
        Belső munkanézet a kurikulum aktuális modulvázaihoz és foglalkozásaihoz.
      </p>
      <nav className="flex flex-wrap gap-3" aria-label="Évfolyamok">
        {years.map(({ year }) => (
          <a className="text-link" key={year} href={`#ev-${year}`}>
            {year}. évfolyam
          </a>
        ))}
      </nav>
      {years.map(({ year, modules }) => (
        <section className="space-y-4" key={year} id={`ev-${year}`}>
          <h2>{year}. évfolyam</h2>
          {!modules.length && (
            <p>Ehhez az évfolyamhoz még nincs EQ-modulváz.</p>
          )}
          {modules.map((unit) => (
            <section
              className="space-y-2"
              key={unit.id}
              id={`${unit.id}-${year}`}
            >
              <h3>{unit.name}</h3>
              <a href={`${editor}unit/${unit.id}/`}>Modul szerkesztése</a>
              <TableScrollArea label={unit.name + " – foglalkozások"}>
                <Table aria-label={unit.name} className="min-w-[44rem]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Alkalom</TableHead>
                      <TableHead>Foglalkozás és rövid leírás</TableHead>
                      <TableHead>Fókusz</TableHead>
                      <TableHead>Tanulási helyzet</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(unit.lessons ?? []).map(
                      (slot: LessonSlot, index: number) => {
                        const lesson =
                          typeof slot === "string"
                            ? lessons.get(slot)
                            : undefined;
                        if (typeof slot === "string" && !lesson) return null;
                        const sessionLabel =
                          typeof slot === "string"
                            ? lesson?.sessionLabel
                            : slot.sessionLabel;
                        return (
                          <TableRow key={index}>
                            <TableCell>{sessionLabel || index + 1}</TableCell>
                            <TableCell>
                              {lesson ? (
                                <>
                                  <strong>{lesson.name}</strong>
                                  <Markdown>{linked(lesson.brief)}</Markdown>
                                  <a
                                    aria-label={`${lesson.name} szerkesztése`}
                                    href={`${editor}lesson/${lesson.id}/`}
                                  >
                                    Szerkesztés
                                  </a>
                                </>
                              ) : (
                                "Kidolgozásra váró foglalkozás"
                              )}
                            </TableCell>
                            <TableCell>
                              <Markdown>{linked(lesson?.focus)}</Markdown>
                            </TableCell>
                            <TableCell>
                              <Markdown>
                                {linked(
                                  typeof slot === "string"
                                    ? lesson?.learningSituation
                                    : slot.note,
                                )}
                              </Markdown>
                            </TableCell>
                          </TableRow>
                        );
                      },
                    )}
                  </TableBody>
                </Table>
              </TableScrollArea>
            </section>
          ))}
        </section>
      ))}
    </section>
  );
}
