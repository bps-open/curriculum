import { useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { Editor } from "@tiptap/react";
import { describe, expect, it, vi } from "vitest";
import { MarkdownEditor, type MarkdownEditorProps } from "./markdown-editor";

const entities = {
  "tool/test-hangulat": {
    type: "tool",
    title: "Test Hangulatmérő",
    summary: "Test összefoglaló.",
  },
  "strand/test#t-1": {
    type: "outcome",
    title: "Test cél",
    subtitle: "Test pillér",
  },
};
const changed = vi.fn();
const searchEntities = vi.fn(async (query: string) =>
  Object.entries(entities)
    .map(([ref, entity]) => ({ ref, ...entity }))
    .filter((entity) =>
      entity.title.toLowerCase().includes(query.toLowerCase()),
    ),
);
const resolveEntity = (ref: string) =>
  entities[ref as keyof typeof entities] ?? null;

async function open(initial: string, props: Partial<MarkdownEditorProps> = {}) {
  changed.mockClear();
  searchEntities.mockClear();
  function Example() {
    const [value, setValue] = useState(initial);
    return (
      <MarkdownEditor
        label="Leírás"
        value={value}
        onChange={(next) => {
          changed(next);
          setValue(next);
        }}
        searchEntities={searchEntities}
        resolveEntity={resolveEntity}
        {...props}
      />
    );
  }
  render(<Example />);
  const dom = await screen.findByRole("textbox", { name: "Leírás" });
  const editor = (dom as unknown as { editor: Editor }).editor;
  const type = (text: string) =>
    act(() => {
      for (const letter of text) {
        const { from, to } = editor.state.selection;
        if (
          !editor.view.someProp("handleTextInput", (handle) =>
            handle(editor.view, from, to, letter, () =>
              editor.state.tr.insertText(letter, from, to),
            ),
          )
        )
          editor.view.dispatch(editor.state.tr.insertText(letter, from, to));
      }
    });
  const press = (key: string, modifiers = {}) =>
    fireEvent.keyDown(dom, { key, ...modifiers });
  const cursorToEnd = () => act(() => void editor.commands.focus("end"));
  return { dom, editor, type, press, cursorToEnd };
}

// The toolbar's native select has options too.
const menu = async () => within(await screen.findByRole("listbox"));

describe("Markdown editor", () => {
  it("does not report loading as a change and shows current titles", async () => {
    const { dom } = await open(
      "* régi lista\n\n[[tool/test-hangulat]], [[tool/test-hangulat|felirat]], [[tool/nincs]]",
    );
    await waitFor(() =>
      expect(dom).toHaveTextContent("Test Hangulatmérő, felirat, tool/nincs"),
    );
    expect(dom.querySelectorAll("[data-broken]")).toHaveLength(1);
    expect(dom.querySelector("[data-broken]")).toHaveClass("text-destructive");
    expect(changed).not.toHaveBeenCalled();
  });

  it("does not call a target broken before its data is known", async () => {
    const { dom } = await open("[[tool/nincs]]", {
      resolveEntity: () => undefined,
    });
    await waitFor(() => expect(dom).toHaveTextContent("tool/nincs"));
    expect(dom.querySelector("[data-broken]")).toBeNull();
  });

  it.each([
    ["[[", "lásd "],
    ["@", "lásd "],
  ])("links an entity with %s, arrows and Enter", async (trigger, before) => {
    const { dom, type, press, cursorToEnd } = await open("Szöveg");
    cursorToEnd();
    type(` ${before}${trigger}test`);
    const options = await (await menu()).findAllByRole("option");
    expect(searchEntities).toHaveBeenCalledTimes(1);
    expect(searchEntities).toHaveBeenCalledWith("test");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    press("ArrowDown");
    expect(screen.getByRole("option", { name: /Test cél/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(dom).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { name: /Test cél/ }).id,
    );
    press("Enter");
    expect(changed).toHaveBeenLastCalledWith(
      `Szöveg ${before}[[strand/test#t-1]]`,
    );
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await waitFor(() => expect(dom).toHaveTextContent("Test cél"));
  });

  it("closes the menu with Escape and keeps the typed text", async () => {
    const { type, press, cursorToEnd } = await open("");
    cursorToEnd();
    type("@test");
    await (await menu()).findAllByRole("option");
    press("Escape");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    type("e");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(changed).toHaveBeenLastCalledWith("@teste");
  });

  it("says when the search fails", async () => {
    const { type, cursorToEnd } = await open("", {
      searchEntities: () => Promise.reject(new Error("offline")),
    });
    cursorToEnd();
    type("[[x");
    expect(await screen.findByText(/A keresés nem sikerült/)).toBeVisible();
  });

  it("does not open a menu in an e-mail address or a fraction", async () => {
    const { type, cursorToEnd } = await open("");
    cursorToEnd();
    type("test@example.com és 1/2");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("offers block types with / without accents", async () => {
    const { type, press, cursorToEnd } = await open("Cím lesz");
    cursorToEnd();
    type(" /cimsor");
    expect((await menu()).getAllByRole("option")).toHaveLength(1);
    press("Enter");
    expect(changed).toHaveBeenLastCalledWith("## Cím lesz");
  });

  it.each([
    ["## Cím", "## Cím"],
    ["- elem", "- elem"],
    ["1. elem", "1. elem"],
    ["> idézet", "> idézet"],
    ["egy **két** há", "egy **két** há"],
    ["egy *két* há", "egy *két* há"],
    ["[[tool/test-hangulat]]", "[[tool/test-hangulat]]"],
  ])("turns typed %j into formatting", async (typed, expected) => {
    const { editor, type, cursorToEnd } = await open("");
    cursorToEnd();
    type(typed);
    expect(changed).toHaveBeenLastCalledWith(expected);
    expect(editor.getText()).not.toMatch(/^(##|-|1\.|>)|\*/);
  });

  it("moves a block with Alt+Shift+arrows and keeps untouched source", async () => {
    const { press, cursorToEnd } = await open("* egy\n\n__kettő__\n\nhárom");
    cursorToEnd();
    press("ArrowUp", { altKey: true, shiftKey: true });
    expect(changed).toHaveBeenLastCalledWith("* egy\n\nhárom\n\n__kettő__");
    press("ArrowUp", { altKey: true, shiftKey: true });
    press("ArrowUp", { altKey: true, shiftKey: true });
    expect(changed).toHaveBeenLastCalledWith("három\n\n* egy\n\n__kettő__");
    press("ArrowDown", { altKey: true, shiftKey: true });
    expect(changed).toHaveBeenLastCalledWith("* egy\n\nhárom\n\n__kettő__");
  });

  it("indents list items with Tab and Shift+Tab", async () => {
    const { press, cursorToEnd } = await open("- egy\n- kettő");
    cursorToEnd();
    press("Tab");
    expect(changed).toHaveBeenLastCalledWith("- egy\n  - kettő");
    press("Tab", { shiftKey: true });
    expect(changed).toHaveBeenLastCalledWith("- egy\n- kettő");
  });

  it("edits a web link with Ctrl+K before the application's own shortcut", async () => {
    const { editor, press } = await open("Test szöveg");
    act(() => void editor.commands.setTextSelection({ from: 1, to: 5 }));
    expect(press("k", { ctrlKey: true })).toBe(false);
    const href = await screen.findByLabelText("Hivatkozás címe");
    expect(href).toHaveFocus();
    fireEvent.change(href, { target: { value: "example.com" } });
    fireEvent.keyDown(href, { key: "Enter" });
    expect(changed).toHaveBeenLastCalledWith(
      "[Test](https://example.com) szöveg",
    );
  });

  it("shows the preview of a selected link and opens its target", async () => {
    const opened = vi.fn();
    const { editor, press } = await open("[[tool/test-hangulat]]", {
      onOpen: opened,
    });
    act(() => void editor.commands.setNodeSelection(1));
    expect(await screen.findByText("Test összefoglaló.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Megnyitás" }));
    press("Enter");
    expect(opened.mock.calls).toEqual([
      ["tool/test-hangulat"],
      ["tool/test-hangulat"],
    ]);
    expect(changed).not.toHaveBeenCalled();
  });

  it("is not editable while disabled", async () => {
    const { dom } = await open("Szöveg", { disabled: true });
    expect(dom).toHaveAttribute("contenteditable", "false");
    expect(screen.getByRole("button", { name: "Félkövér" })).toBeDisabled();
  });
});
