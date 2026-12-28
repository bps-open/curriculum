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
import { incompleteGoals, withStage } from "./stage-goals";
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
      disabled={false}
      onChange={setStrand}
      form={<p>Teljes adatlap</p>}
    />
  );
}
const goal = (stage = 0, index = 0) =>
  current.stageOutcomes[stage].outcomes[index];
const stageList = (name: string) =>
  within(screen.getByRole("region", { name }));
const edit = (text: string) =>
  fireEvent.click(screen.getByRole("button", { name: new RegExp("^" + text) }));
const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const done = () =>
  fireEvent.click(screen.getByRole("button", { name: "Kész" }));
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
  it("moves a goal into an empty chapter without changing its id or losing its type", () => {
    render(<Editor />);
    openGoals();
    const list = stageList("Alapozó");
    fireEvent.click(list.getByRole("button", { name: "Új fejezet" }));
    const chapter = list.getByRole("textbox", { name: "Új fejezet" });
    fireEvent.change(chapter, { target: { value: "Napló" } });
    fireEvent.keyDown(chapter, { key: "Enter" });
    fireEvent.keyDown(list.getByRole("textbox", { name: "Új cél" }), {
      key: "Escape",
    });
    expect(current.stageOutcomes[0].outcomes).toEqual(
      area.stageOutcomes[0].outcomes,
    );
    fireEvent.keyDown(
      list.getByRole("button", { name: /^Gyakorolja az én-üzenetet/ }),
      { key: "ArrowDown", ctrlKey: true, altKey: true },
    );
    edit("Gyakorolja");
    type(/^Célfajta/, "CanDo");
    done();
    expect(goal(0, 1)).toEqual({
      ...area.stageOutcomes[0].outcomes[1],
      chapter: "Napló",
      "x-bps-goalType": "CanDo",
    });
    expect(goal()).toEqual(area.stageOutcomes[0].outcomes[0]);
  });

  it("labels a stage goal with one of the six types and keeps an internal note", () => {
    render(<Editor />);
    openGoals();
    edit("Megnevezi");
    expect(screen.queryByRole("radiogroup")).toBeNull();
    type(/^Célfajta/, "CanDo");
    type(/^Megjegyzés/, "Egyeztetni");
    type("Új cél", "Pontosan megnevezi az érzést.");
    expect(goal().text).toBe("Megnevezi az érzést.");
    done();
    expect(goal()).toEqual({
      id: "lo-1",
      kind: "skill",
      text: "Pontosan megnevezi az érzést.",
      "x-bps-goalType": "CanDo",
      "x-bps-note": "Egyeztetni",
    });
    edit("Pontosan");
    type(/^Célfajta/, "");
    type(/^Megjegyzés/, "");
    done();
    expect("x-bps-goalType" in goal()).toBe(false);
    expect("x-bps-note" in goal()).toBe(false);
  });

  it("protects a goal that modules build on and moves it with its id", () => {
    render(<Editor />);
    openGoals();
    fireEvent.click(
      stageList("Alapozó").getByRole("button", { name: "Mozgatás · Megnevezi az érzést." }),
    );
    expect(screen.getByRole("button", { name: "Törlés" })).toBeDisabled();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    edit("Megnevezi");
    expect(screen.getByRole("link", { name: "Test modul" })).toHaveAttribute(
      "href",
      "/curriculum/editor/TEST-CUR/unit/modul/?view=implementations#lo-1",
    );
    type("Pedagógiai szakasz", "03-04");
    done();
    expect(goal(1)).toEqual(area.stageOutcomes[0].outcomes[0]);
    expect(current.stageOutcomes[0].outcomes).toHaveLength(1);
    expect(
      stageList("Felfedezés").getByText("Megnevezi az érzést."),
    ).toBeVisible();
  });

  it("adds a goal, can undo it and shows the parent's guide", () => {
    render(<Editor />);
    openGoals();
    expect(screen.getByText("A pillér irányelve.")).toBeInTheDocument();
    const list = stageList("Alapozó");
    fireEvent.click(list.getByRole("button", { name: "Új cél" }));
    fireEvent.change(list.getByRole("textbox", { name: "Új cél" }), {
      target: { value: "Segítséget kér." },
    });
    fireEvent.click(list.getByRole("button", { name: "Hozzáadás" }));
    expect(goal(0, 2)).toEqual({
      id: expect.stringMatching(/^lo(-[1-9][0-9]*)+$/),
      text: "Segítséget kér.",
    });
    fireEvent.click(list.getByRole("button", { name: "Vond vissza" }));
    expect(current.stageOutcomes[0].outcomes).toHaveLength(2);
  });

  it("opens the goal named in the address", () => {
    window.history.replaceState(
      null,
      "",
      "/curriculum/editor/TEST-CUR/strand/onmagam/#lo-2",
    );
    render(<Editor />);
    expect(
      screen.getByRole("button", { name: /^Gyakorolja az én-üzenetet/ }),
    ).toHaveFocus();
  });

  it("drops an emptied stage and counts a goal without text as incomplete", () => {
    const one = {
      stageOutcomes: [{ stage: "01-02", outcomes: [{ id: "lo-9", text: "Cím" }] }],
    };
    expect(withStage(one, "01-02", { outcomes: [] }, ["01-02"])).toEqual({});
    expect(
      incompleteGoals({ outcomes: [{ id: "lo-1", text: " " }] }),
    ).toHaveLength(1);
  });
});
