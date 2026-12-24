import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useState } from "react";
import { ReadEntity } from "./Content";
import { SchemaField } from "./SchemaForm";
afterEach(cleanup);
it("renders real criteria as table rows and only shows recorded optional columns", () => {
  render(
    <ReadEntity
      code="TEST"
      entity={{
        rubric: [
          { criterion: "Önreflexió", description: "Indokolja a választását." },
          {
            criterion: "Együttműködés",
            indicators: ["Segítséget kér"],
            levels: [
              { label: "Önálló", description: "Önállóan segítséget kér." },
            ],
          },
        ],
      }}
    />,
  );
  const table = screen.getByRole("table");
  expect(within(table).getAllByRole("row")).toHaveLength(3);
  expect(
    within(table).getByRole("columnheader", { name: "Teljesítményszintek" }),
  ).toBeInTheDocument();
  expect(
    within(table).getByRole("rowheader", { name: "Önreflexió" }),
  ).toBeInTheDocument();
  expect(
    within(table).getByText("Önállóan segítséget kér."),
  ).toBeInTheDocument();
  expect(
    within(table).queryByRole("columnheader", { name: "Kód" }),
  ).not.toBeInTheDocument();
});
it("edits and reorders table rows without losing optional fields or extensions", () => {
  function Form() {
    const [value, setValue] = useState([
      {
        criterion: "Első",
        description: "Régi leírás",
        "x-note": "Megőrzendő",
        levels: [{ label: "Önálló" }],
      },
      {
        criterion: "Második",
        description: "Másik leírás",
        "x-note": "Másik adat",
        levels: [],
      },
    ]);
    return (
      <>
        <SchemaField
          field="rubric"
          label="Értékelési rubrika"
          defs={{}}
          choices={[]}
          value={value}
          onChange={setValue}
          schema={{
            type: "array",
            items: {
              type: "object",
              required: ["criterion"],
              properties: {
                criterion: { type: "string" },
                description: { type: "string" },
                levels: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: { label: { type: "string" } },
                  },
                },
              },
              patternProperties: { "^x-": {} },
            },
          }}
        />
        <output data-testid="value">{JSON.stringify(value)}</output>
      </>
    );
  }
  render(<Form />);
  fireEvent.change(screen.getByDisplayValue("Régi leírás"), {
    target: { value: "Új leírás" },
  });
  fireEvent.click(
    screen.getByRole("button", { name: "Értékelési rubrika: lejjebb 1" }),
  );
  const value = JSON.parse(screen.getByTestId("value").textContent!);
  expect(value[1]).toEqual({
    criterion: "Első",
    description: "Új leírás",
    "x-note": "Megőrzendő",
    levels: [{ label: "Önálló" }],
  });
  expect(value[0].criterion).toBe("Második");
});
