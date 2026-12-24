import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { EqModuleTable } from "./EqModuleTable";
import type { Document } from "./workflow-model";

afterEach(cleanup);

it("shows the current lesson fields in programme order without unrelated modules or missing records", () => {
  const doc: Document = {
    curriculum: { id: "BPS-JOLLET" },
    vocabularies: {},
    entities: [
      {
        type: "programme",
        id: "eq-5",
        name: "Ötödik év",
        strands: ["erzelmi-intelligencia"],
        yearGroups: [5],
        units: ["second", "first", "archived", "withheld"],
      },
      {
        type: "programme",
        id: "other",
        name: "Másik program",
        yearGroups: [5],
        strands: ["movement"],
        units: ["other"],
      },
      { type: "unit", id: "first", name: "Első a katalógusban" },
      {
        type: "unit",
        id: "second",
        name: "Második a katalógusban",
        lessons: ["withheld", "eq-lesson", { sessionLabel: "3" }],
      },
      {
        type: "unit",
        id: "archived",
        name: "Archív modul",
        status: "archived",
      },
      { type: "unit", id: "other", name: "Másik modul" },
      {
        type: "lesson",
        id: "eq-lesson",
        name: "Mi a szösz az EQ?",
        sessionLabel: "2",
        brief: "Rövid leírás: [[lesson/eq-lesson]]",
        focus: "Fókusz",
        learningSituation: "A kártya kérdéseit járjuk körbe.",
      },
    ],
  };
  const { rerender } = render(<EqModuleTable doc={doc} fragment="" />);
  expect(
    screen
      .getAllByRole("table")
      .map((table) => table.getAttribute("aria-label")),
  ).toEqual(["Második a katalógusban", "Első a katalógusban"]);
  const table = screen.getByRole("table", { name: "Második a katalógusban" });
  expect(
    within(table).getByRole("link", { name: "Mi a szösz az EQ?" }),
  ).toHaveAttribute("href", "/curriculum/editor/BPS-JOLLET/lesson/eq-lesson/");
  expect(within(table).getAllByRole("row")).toHaveLength(3);
  expect(
    within(table).getByText("A kártya kérdéseit járjuk körbe."),
  ).toBeVisible();
  expect(
    within(table).getByText("Kidolgozásra váró foglalkozás"),
  ).toBeVisible();
  const refreshed = {
    ...doc,
    entities: doc.entities.map((entity) =>
      entity.id === "eq-lesson"
        ? { ...entity, learningSituation: "A javított szöveg." }
        : entity,
    ),
  };
  rerender(<EqModuleTable doc={refreshed} fragment="" />);
  expect(screen.getByText("A javított szöveg.")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Mi a szösz az EQ? szerkesztése" }),
  ).toHaveAttribute("href", "/curriculum/editor/BPS-JOLLET/lesson/eq-lesson/");
});
