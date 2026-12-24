import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { menuView, sectionOf, sections, SectionMenu } from "./EditorNavigation";
import { ToolPages, Tools } from "./Tools";
import { views } from "./model";
import type { Document } from "./workflow-model";

afterEach(cleanup);

describe("editor menu", () => {
  it("keeps every workspace view reachable from one section", () => {
    const pages = sections.flatMap((s) => s.pages.map(([page]) => page));
    expect(new Set(pages).size).toBe(pages.length);
    expect(Object.keys(views).filter((view) => !sectionOf(view))).toEqual([]);
  });
  it("opens the pages of the current section and marks the current page", () => {
    const open = vi.fn();
    render(<SectionMenu view="goal-directory" open={open} />);
    expect(screen.getByRole("button", { name: "Célok" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("button", { name: "Tanterv" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Fogalmi háló" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tanterv" }));
    expect(screen.queryByRole("button", { name: "Célok" })).toBeNull();
    expect(screen.getByRole("button", { name: "Tanterv" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(open).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Eszközök" }));
    expect(open).toHaveBeenCalledWith("tools");
    fireEvent.click(screen.getByRole("button", { name: "Kiadványok" }));
    expect(open).toHaveBeenCalledWith("publications");
  });
  it("keeps an open item in its own section", () => {
    expect(menuView("plan", "unit")).toBe("browse-overview");
    expect(menuView("browse-overview", "unit")).toBe("browse-overview");
    expect(menuView("tasks", "strand")).toBe("plan");
    expect(menuView("tasks")).toBe("tasks");
  });
  it("opens annual learning sequences under Tananyag (modulok)", () => {
    const open = vi.fn();
    render(<SectionMenu view="timeline" open={open} />);
    expect(screen.getByRole("button", { name: "Tananyag (modulok)" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("button", { name: "Tanulási ívek" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("button", { name: "Modulok időrendje" })).toBeNull();
    expect(screen.getByRole("button", { name: "Modulok" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tanulási ívek" }));
    expect(open).toHaveBeenCalledWith("programmes");
    expect(menuView("tasks", "programme")).toBe("programmes");
  });
});

describe("tools", () => {
  const doc: Document = {
    curriculum: { id: "TEST-CUR" },
    vocabularies: {},
    entities: [
      { type: "strand", id: "eq", name: "Test pillér" },
      {
        type: "tool",
        id: "kor",
        name: "Test kör",
        strands: ["eq"],
        introducedInYear: 2,
      },
      {
        type: "tool",
        id: "kor-kezikonyv",
        name: "Test kör – belső kézikönyv",
        visibility: "internal",
      },
      { type: "tool", id: "arva-kezikonyv", name: "Test árva kézikönyv" },
    ],
  };
  it("lists a tool once, with its internal handbook beside it", () => {
    render(<Tools code="TEST-CUR" doc={doc} create={() => {}} />);
    expect(screen.getAllByRole("row")).toHaveLength(3);
    const row = screen.getByRole("link", { name: "Test kör" }).closest("tr");
    expect(row).toHaveTextContent("Test pillér");
    expect(row).toHaveTextContent("2. évfolyam");
    expect(
      screen.getByRole("link", { name: /Test kör – belső kézikönyv/ }),
    ).toHaveAttribute(
      "href",
      "/curriculum/editor/TEST-CUR/tool/kor-kezikonyv/?view=tools",
    );
    expect(screen.getByText("Test árva kézikönyv")).toBeInTheDocument();
  });
  it("switches between the description and the handbook", () => {
    const { rerender } = render(
      <ToolPages code="TEST-CUR" doc={doc} slug="kor-kezikonyv" />,
    );
    expect(
      screen.getByRole("link", { name: "Belső kézikönyv" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Leírás" })).toHaveAttribute(
      "href",
      "/curriculum/editor/TEST-CUR/tool/kor/?view=tools",
    );
    rerender(<ToolPages code="TEST-CUR" doc={doc} slug="arva-kezikonyv" />);
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
