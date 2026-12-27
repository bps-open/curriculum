import {
  cleanup,
  fireEvent,
  render as renderOpen,
  screen,
  within,
} from "@testing-library/react";
import type { ReactElement } from "react";
import { InlineEditContext } from "./SchemaForm";

// These tests are about editing values; the inline read view has its own test.
const render = (ui: ReactElement) =>
  renderOpen(
    <InlineEditContext.Provider value={false}>{ui}</InlineEditContext.Provider>,
  );
import { useEffect, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { CurriculumTree, curriculumTree } from "./CurriculumTree";
import { incompleteGoals, moveGoal } from "./stage-goals";
import { StrandEditor } from "./StrandEditor";
import type { Document } from "./workflow-model";

const area = {
  type: "strand",
  id: "onmagam",
  name: "Test terület",
  "x-bps-strandLevel": "developmentArea",
  stageOutcomes: [
    {
      stage: "01-02",
      outcomes: [
        { id: "lo-1", kind: "skill", text: "Megnevezi az érzést." },
        { id: "lo-2", text: "Gyakorolja az én-üzenetet." },
      ],
    },
  ],
};
const doc: Document = {
  curriculum: { id: "TEST-CUR", name: "Test tantárgy", strands: ["eq"] },
  vocabularies: {
    stages: {
      "01-02": { name: "Alapozó", yearGroups: [1, 2] },
      "03-04": { name: "Felfedezés", yearGroups: [3, 4] },
    },
  },
  entities: [
    {
      type: "strand",
      id: "eq",
      name: "Test pillér",
      subStrands: ["onmagam"],
      stageOutcomes: [
        { stage: "01-02", outcomes: [], summary: "A pillér irányelve." },
      ],
    },
    area,
    { type: "strand", id: "regi", name: "Test régi pillér" },
    {
      type: "unit",
      id: "modul",
      name: "Test modul",
      learningOutcomes: [
        { id: "lo-1", text: "Modulcél", supports: ["strand/onmagam#lo-1"] },
      ],
    },
  ],
};
let current: any;
function Editor() {
  const [strand, setStrand] = useState<any>(area);
  useEffect(() => {
    current = strand;
  }, [strand]);
  return (
    <StrandEditor
      code="TEST-CUR"
      strand={strand}
      doc={doc}
      defs={{}}
      properties={{}}
      choices={[]}
      usedIds={["lo-1", "lo-2", "lo-3"]}
      disabled={false}
      onChange={setStrand}
      form={<p>Teljes adatlap</p>}
    />
  );
}
const goal = (stage = 0, index = 0) =>
  current.stageOutcomes[stage].outcomes[index];
const panel = () =>
  within(screen.getByRole("region", { name: "Kijelölt cél" }));
const type = (label: string, value: string) =>
  fireEvent.change(panel().getByLabelText(label), { target: { value } });
const openGoals = () =>
  fireEvent.mouseDown(screen.getByRole("tab", { name: "Szakaszcélok" }), {
    button: 0,
    ctrlKey: false,
  });

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/");
});

describe("curriculum tree", () => {
  it("puts every strand under its parent and lists the unplaced ones", () => {
    const { rows, loose } = curriculumTree(doc);
    expect(
      rows.map(({ strand, ancestors }) => [strand.id, ancestors.length]),
    ).toEqual([
      ["eq", 0],
      ["onmagam", 1],
    ]);
    expect(loose.map((s) => s.id)).toEqual(["regi"]);
    render(
      <CurriculumTree
        code="TEST-CUR"
        doc={doc}
        slug="onmagam"
        create={() => {}}
        onPick={() => {}}
      />,
    );
    const link = screen.getByRole("link", { name: /Test terület/ });
    expect(link).toHaveAttribute("aria-current", "page");
    expect(link).toHaveAttribute(
      "href",
      "/curriculum/editor/TEST-CUR/strand/onmagam/?view=plan",
    );
    fireEvent.click(screen.getByRole("button", { name: /Becsukás:/ }));
    expect(screen.queryByRole("link", { name: /Test terület/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Kinyitás:/ }));
    expect(screen.getByRole("link", { name: /Test terület/ })).toBeVisible();
  });
});

describe("stage goals", () => {
  it("moves a stage goal under a chapter and keeps the reserved ID and type", async () => {
    render(<Editor />);
    openGoals();
    fireEvent.click(
      screen.getByRole("button", { name: "Fejezetek és sorrend" }),
    );
    const list = within(await screen.findByRole("dialog"));
    const press = (name: string) =>
      fireEvent.click(list.getByRole("button", { name }));
    const enter = (label: string, value: string) => {
      const input = list.getByRole("textbox", { name: label });
      fireEvent.change(input, { target: { value } });
      fireEvent.keyDown(input, { key: "Enter" });
    };
    press("Új fejezet");
    enter("Új fejezet", "Napló");
    fireEvent.keyDown(list.getByRole("textbox", { name: "Új cél" }), {
      key: "Escape",
    });
    press("Átvétel a piszkozatba");
    expect(list.getByRole("alert")).toHaveTextContent("Napló");
    fireEvent.keyDown(
      list.getByRole("button", { name: /^Gyakorolja az én-üzenetet/ }),
      { key: "ArrowDown", ctrlKey: true, altKey: true },
    );
    fireEvent.click(list.getByText("Gyakorolja az én-üzenetet."));
    fireEvent.change(list.getByLabelText("Célfajta"), {
      target: { value: "CanDo" },
    });
    press("Kész");
    press("Átvétel a piszkozatba");
    expect(goal(0, 1)).toEqual({
      ...area.stageOutcomes[0].outcomes[1],
      chapter: "Napló",
      "x-bps-goalType": "CanDo",
    });
    expect(goal()).toEqual(area.stageOutcomes[0].outcomes[0]);
  });

  it("labels a stage goal with one of the six types, with no feedback branch", () => {
    render(<Editor />);
    openGoals();
    expect(panel().getByLabelText("Cél")).toHaveValue("Megnevezi az érzést.");
    expect(panel().queryByRole("radiogroup")).toBeNull();
    expect(panel().getByLabelText("Célfajta")).toHaveValue("");
    type("Célfajta", "CanDo");
    expect(goal()["x-bps-goalType"]).toBe("CanDo");
    expect(goal()["x-bps-goal"]).toBeUndefined();
    type("Célfajta", "");
    expect("x-bps-goalType" in goal()).toBe(false);
    type("Cél", "Pontosan megnevezi az érzést.");
    expect(goal()).toEqual({
      id: "lo-1",
      kind: "skill",
      text: "Pontosan megnevezi az érzést.",
    });
    expect(incompleteGoals(current)).toEqual([]);
  });

  it("groups adjacent goals without creating a goal and lets the editor clear the title", () => {
    render(<Editor />);
    openGoals();
    type("Fejezetcím", "Önismeret");
    fireEvent.click(
      screen.getByRole("button", { name: "Gyakorolja az én-üzenetet." }),
    );
    type("Fejezetcím", "Önismeret");
    expect(screen.getAllByRole("heading", { name: "Önismeret" })).toHaveLength(
      1,
    );
    expect(current.stageOutcomes[0].outcomes).toEqual(
      area.stageOutcomes[0].outcomes.map((g) => ({
        ...g,
        chapter: "Önismeret",
      })),
    );
    type("Fejezetcím", "");
    expect(goal(0, 1)).toEqual(area.stageOutcomes[0].outcomes[1]);
  });

  it("protects a goal that modules build on and moves it with its id", () => {
    render(<Editor />);
    openGoals();
    expect(panel().getByRole("link", { name: "Test modul" })).toHaveAttribute(
      "href",
      "/curriculum/editor/TEST-CUR/unit/modul/?view=implementations#lo-1",
    );
    expect(panel().getByRole("button", { name: "Cél törlése" })).toBeDisabled();
    type("Pedagógiai szakasz", "03-04");
    expect(goal(1)).toEqual(area.stageOutcomes[0].outcomes[0]);
    expect(current.stageOutcomes[0].outcomes).toHaveLength(1);
    expect(panel().getByLabelText("Cél")).toHaveValue("Megnevezi az érzést.");
  });

  it("adds a goal with an id that was never used and shows the parent's guide", () => {
    render(<Editor />);
    openGoals();
    expect(screen.getByText("A pillér irányelve.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Új szakaszcél" }));
    expect(goal(0, 2)).toEqual({ id: "lo-4", text: "" });
    expect(incompleteGoals(current).map((g) => g.id)).toEqual(["lo-4"]);
    fireEvent.click(panel().getByRole("button", { name: "Cél törlése" }));
    expect(current.stageOutcomes[0].outcomes).toHaveLength(2);
  });

  it("opens the goal named in the address", () => {
    window.history.replaceState(
      null,
      "",
      "/curriculum/editor/TEST-CUR/strand/onmagam/#lo-2",
    );
    render(<Editor />);
    expect(panel().getByLabelText("Cél")).toHaveValue(
      "Gyakorolja az én-üzenetet.",
    );
  });

  it("drops an emptied stage and counts a goal without text as incomplete", () => {
    const worded = { id: "lo-9", text: "Cím" };
    const one = { stageOutcomes: [{ stage: "01-02", outcomes: [worded] }] };
    expect(moveGoal(one, "lo-9", "01-02", "", ["01-02"])).toEqual({
      outcomes: [worded],
    });
    expect(
      incompleteGoals({ outcomes: [{ id: "lo-1", text: " " }] }),
    ).toHaveLength(1);
  });
});
