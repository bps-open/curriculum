import { useState } from "react";
import {
  cleanup,
  fireEvent,
  render as renderOpen,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import userEvent from "@testing-library/user-event";

// These tests are about editing values; the inline read view has its own test.
const render = (ui: ReactElement) =>
  renderOpen(
    <InlineEditContext.Provider value={false}>{ui}</InlineEditContext.Provider>,
  );
import { afterEach, describe, expect, it } from "vitest";
import curriculumSchema from "../../formats/schema/bps-curriculum.schema.json";
import { InlineEditContext, SchemaField } from "./SchemaForm";

afterEach(cleanup);

const rubricSchema = {
  type: "object",
  properties: {
    criterion: { type: "string" },
    levels: {
      type: "array",
      items: {
        type: "object",
        properties: {
          label: { type: "string" },
          description: { type: "string" },
        },
      },
    },
  },
};

describe("structured schema editing", () => {
  it("selects and reorders programme modules by title while storing their IDs", async () => {
    const choices = [
      { id: "first", name: "Hangulatház", type: "unit", reference: "unit/first" },
      { id: "second", name: "Érzelmes küldetések", type: "unit", reference: "unit/second" },
    ];
    function Form() {
      const [value, setValue] = useState(["first"]);
      return (
        <>
          <SchemaField
            schema={curriculumSchema.$defs.Programme.properties.units}
            defs={curriculumSchema.$defs}
            value={value}
            onChange={setValue}
            choices={choices}
            field="units"
            label="Modulok"
          />
          <output>{value.join(",")}</output>
        </>
      );
    }
    render(<Form />);
    expect(screen.getByRole("combobox", { name: "Modulok 1" })).toHaveValue("Hangulatház");
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Hozzáadás" }));
    await user.type(screen.getByRole("combobox", { name: "Modulok 2" }), "erzelmes");
    await user.click(screen.getByRole("option", { name: "Érzelmes küldetések" }));
    expect(screen.getByRole("combobox", { name: "Modulok 2" })).toHaveValue("Érzelmes küldetések");
    await user.click(screen.getByRole("button", { name: "Modulok: feljebb 2" }));
    expect(screen.getByText("second,first", { selector: "output" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Modulok 1" })).toHaveValue("Érzelmes küldetések");
  });

  it("previews managed images while leaving the Markdown editable", () => {
    const src = `/curriculum/images/BPS-JOLLET/${"a".repeat(64)}/`;
    const markdown = `![Hangulatmérő](${src})\n![Craft](https://resv2.craft.do/old.png)`;
    const { unmount } = render(
      <SchemaField
        schema={{ type: "string" }}
        defs={{}}
        value={markdown}
        onChange={() => {}}
        choices={[]}
        field="body"
        label="Leírás"
      />,
    );
    expect(screen.getByRole("img", { name: "Hangulatmérő" })).toHaveAttribute(
      "src",
      src,
    );
    expect(
      screen.queryByRole("img", { name: "Craft" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Leírás" })).toHaveValue(
      markdown,
    );
    unmount();
  });

  it("opens a managed attachment from the current backend", () => {
    const src = `/curriculum/images/BPS-JOLLET/${"b".repeat(64)}/`;
    const { unmount } = render(
      <SchemaField
        schema={{ type: "string" }}
        defs={{}}
        value={`https://admin.budapestschool.org${src}`}
        onChange={() => {}}
        choices={[]}
        field="url"
        label="Link"
      />,
    );
    expect(screen.getByRole("img", { name: "Csatolt kép" })).toHaveAttribute(
      "src",
      src,
    );
    unmount();
  });

  it("edits nested rubric levels without exposing JSON", () => {
    function Form() {
      const [value, setValue] = useState({
        criterion: "Önreflexió",
        levels: [
          { label: "Önálló", description: "Elmagyarázza a választását." },
        ],
      });
      return (
        <>
          <SchemaField
            schema={rubricSchema}
            defs={{}}
            value={value}
            onChange={setValue}
            choices={[]}
            label="Értékelés"
          />
          <output>{value.levels[0].description}</output>
        </>
      );
    }
    render(<Form />);
    fireEvent.change(screen.getByLabelText("Leírás"), {
      target: { value: "Új értékelési leírás." },
    });
    expect(
      screen.getByText("Új értékelési leírás.", { selector: "output" }),
    ).toBeInTheDocument();
  });
  it("supports all five kinds including habit", () => {
    render(
      <SchemaField
        schema={{
          type: "string",
          enum: ["knowledge", "understanding", "skill", "attitude", "habit"],
        }}
        defs={{}}
        value="habit"
        onChange={() => {}}
        choices={[]}
        label="Célfajta"
        field="kind"
      />,
    );
    expect(screen.getByRole("option", { name: "Szokás" })).toBeInTheDocument();
  });

  it("opens a stored goal branch and builds its ranked replacement", () => {
    const defs = curriculumSchema.$defs;
    function Form() {
      const [value, setValue] = useState<Record<string, unknown>>({
        id: "lo-1",
        text: "Beszélgetés az érzésekről",
        "x-bps-goal": { type: "Encounter", situation: "Mesekör" },
      });
      return (
        <>
          <SchemaField
            schema={defs.ModuleOutcome}
            defs={defs}
            value={value}
            onChange={setValue}
            choices={[]}
            label="Cél"
          />
          <output aria-label="Mentendő cél">
            {JSON.stringify(value["x-bps-goal"])}
          </output>
        </>
      );
    }
    render(<Form />);
    expect(screen.getByDisplayValue("Mesekör")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Visszajelzési cél formátuma"), {
      target: { value: "1" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: /Elvárt fokozat/ }), {
      target: { value: "Independently" },
    });
    expect(
      screen.getByRole("status", { name: "Mentendő cél" }),
    ).toHaveTextContent(
      '{"type":"CanDo","statement":"","expected":"Independently","evidence":{"WithGuidance":"","Independently":""}}',
    );
  });

  it("allocates a subject goal ID across stage groups and retired IDs", () => {
    const defs = curriculumSchema.$defs;
    function Form() {
      const [value, setValue] = useState({
        stageOutcomes: [
          {
            stage: "09-10",
            outcomes: [{ id: "lo-1", text: "Visszajelzést ad." }],
          },
          { stage: "07-08", outcomes: [] },
        ],
      });
      return (
        <SchemaField
          schema={defs.Curriculum}
          defs={defs}
          value={value}
          onChange={setValue}
          choices={[]}
          outcomeIds={["lo-1", "lo-2"]}
          label="Kurikulum"
        />
      );
    }
    render(<Form />);
    const secondStage = screen.getByRole("group", {
      name: "Szakaszvégi eredmények 2",
    });
    fireEvent.click(
      within(secondStage).getByRole("button", { name: "Hozzáadás" }),
    );
    expect(within(secondStage).getByDisplayValue("lo-3")).toBeInTheDocument();
    expect(
      within(secondStage).queryByLabelText("Visszajelzési cél formátuma"),
    ).toBeNull();
  });

  it("shows one row per module goal and picks supporting goals by text", () => {
    const defs = curriculumSchema.$defs;
    const pillarGoal = {
      id: "lo-1",
      type: "outcome",
      reference: "strand/eq#lo-1",
      name: "Felismeri az alapérzelmeket.",
    };
    const stageGoal = {
      id: "lo-2",
      type: "outcome",
      reference: "strand/eq#lo-2",
      name: "Megnevezi a saját érzéseit.",
    };
    const ownGoal = {
      id: "lo-1",
      type: "outcome",
      reference: "unit/eq-module#lo-1",
      name: "A modul egyik célja.",
    };
    function Form() {
      const [goals, setGoals] = useState([
        {
          id: "lo-1",
          text: "A modul egyik célja.",
          supports: [pillarGoal.reference],
        },
        { id: "lo-2", text: "A modul másik célja." },
      ]);
      return (
        <>
          <SchemaField
            schema={defs.Unit.properties.learningOutcomes}
            defs={defs}
            field="learningOutcomes"
            label="Tanulási eredmények"
            value={goals}
            choices={[pillarGoal, stageGoal, ownGoal]}
            supportChoices={[pillarGoal, stageGoal]}
            onChange={setGoals}
          />
          <output>{JSON.stringify(goals[0].supports)}</output>
        </>
      );
    }
    render(<Form />);
    const list = within(
      screen.getByRole("list", { name: "Tanulási eredmények" }),
    );
    expect(list.getAllByRole("listitem", { name: undefined })).not.toHaveLength(
      0,
    );
    expect(list.getAllByDisplayValue(/A modul .* célja\./)).toHaveLength(2);
    fireEvent.click(
      screen.getByRole("button", { name: "Fejezetek és sorrend" }),
    );
    const sheet = within(screen.getByRole("dialog"));
    fireEvent.click(sheet.getByText("A modul egyik célja.", { exact: true }));
    const draft = sheet.getByRole("textbox", { name: "Új cél" });
    fireEvent.change(draft, { target: { value: "Módosított modulcél." } });
    fireEvent.click(sheet.getByRole("button", { name: "Kész" }));
    fireEvent.click(
      sheet.getByRole("button", { name: "Átvétel a piszkozatba" }),
    );
    expect(list.getByDisplayValue("Módosított modulcél.")).toBeVisible();
    expect(list.getByText(pillarGoal.name)).toBeVisible();
    fireEvent.click(
      list.getByRole("button", {
        name: "Ezt a célt szolgálja 1: cél kapcsolása",
      }),
    );
    const picker = within(screen.getByRole("dialog"));
    expect(picker.queryByText(ownGoal.name)).toBeNull();
    fireEvent.change(picker.getByRole("searchbox"), {
      target: { value: "erzes" },
    });
    expect(picker.queryByText(pillarGoal.name)).toBeNull();
    fireEvent.click(picker.getByRole("checkbox", { name: stageGoal.name }));
    expect(screen.getByRole("status", { hidden: true })).toHaveTextContent(
      stageGoal.reference,
    );
    fireEvent.click(picker.getByRole("button", { name: "Kész" }));
    fireEvent.click(
      list.getByRole("button", { name: `Leválasztás: ${pillarGoal.name}` }),
    );
    expect(screen.getByRole("status")).not.toHaveTextContent(
      pillarGoal.reference,
    );
  });
});

describe("inline edit", () => {
  function Inline() {
    const [value, setValue] = useState<string | undefined>("Régi leírás");
    return (
      <>
        <SchemaField
          label="Leírás"
          field="summary"
          schema={{ type: "string" }}
          defs={{}}
          choices={[]}
          value={value}
          onChange={setValue}
        />
        <output>{value ?? "üres"}</output>
      </>
    );
  }
  it("shows saved text as text, edits on click and cancels with Escape", () => {
    renderOpen(<Inline />);
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Régi leírás" }));
    const box = screen.getByRole("textbox");
    expect(box).toHaveFocus();
    fireEvent.change(box, { target: { value: "Új leírás" } });
    expect(screen.getByRole("status")).toHaveTextContent("Új leírás");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Régi leírás");
    expect(screen.getByRole("button", { name: "Régi leírás" })).toHaveFocus();
  });
  it("offers an empty field as an add button", () => {
    renderOpen(
      <SchemaField
        label="Leírás"
        field="summary"
        schema={{ type: "string" }}
        defs={{}}
        choices={[]}
        value={undefined}
        onChange={() => {}}
      />,
    );
    expect(
      screen.getByRole("button", { name: "+ Leírás hozzáadása" }),
    ).toBeInTheDocument();
  });
});
