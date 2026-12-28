import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import { ListEditor, type ListEditorEntry, type ListEditorItem } from "./list-editor";
import { adjacent, moveRow } from "./list-editor-order";

type Row = ListEditorItem & { note?: string };
const a = { id: "a", title: "Alpha", note: "note A" };
const b = { id: "b", title: "Beta" };
const c = { id: "c", title: "Gamma" };
const first = { id: "x", title: "First", items: [a, b] };
const second = { id: "y", title: "Second", items: [c] };
function Example({ grouped = false, keep }: { grouped?: boolean; keep?: string }) {
  const [value, setValue] = useState<ListEditorEntry<Row>[]>(grouped ? [first, second] : [a, b]);
  return (
    <ListEditor<Row>
      label="Test"
      value={value}
      onChange={setValue}
      addLabel="Add row"
      createItem={() => ({ id: crypto.randomUUID(), title: "" })}
      groups={grouped ? { addLabel: "Add group", createId: () => crypto.randomUUID() } : undefined}
      renderMeta={(r) => r.note}
      keepReason={(r) => (r.id === "a" ? keep : undefined)}
      renderDetails={(r, update) => (
        <input
          aria-label="Note"
          value={r.note ?? ""}
          onChange={(e) => update({ ...r, note: e.target.value })}
        />
      )}
    />
  );
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const title = () => screen.getByRole<HTMLInputElement>("textbox", { name: "Add row" });

describe("ListEditor", () => {
  it("explains why an item stays and keeps a pasted title on one line", async () => {
    const user = userEvent.setup();
    render(<Example keep="Still in use" />);
    button("Mozgatás · Alpha").focus();
    await user.keyboard("{Enter}");
    expect(button("Törlés")).toBeDisabled();
    expect(screen.getByText("Still in use")).toBeVisible();
    await user.keyboard("{Escape}");
    button("Mozgatás · Beta").focus();
    await user.keyboard("{Enter}");
    expect(button("Törlés")).toBeEnabled();
    await user.keyboard("{Escape}");
    await user.click(button("Add row"));
    await user.paste("Two\nlines");
    expect(title()).toHaveValue("Two lines");
  });

  it("cancels the title draft when an outer sheet prevented its own dismissal", async () => {
    const user = userEvent.setup();
    render(
      <div
        onKeyDownCapture={(e) => {
          if (e.key === "Escape") e.preventDefault();
        }}
      >
        <Example />
      </div>,
    );
    await user.click(button("Add row"));
    await user.keyboard("Draft{Escape}");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("Draft")).toBeNull();
  });

  it("keeps focus while entering consecutive rows and drops an empty draft", async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(button("Add row"));
    await user.keyboard("Third{Enter}Fourth{Enter}");
    expect(title()).toHaveFocus();
    expect(title()).toHaveValue("");
    await user.keyboard("{Enter}");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(button(/^Third/)).toBeVisible();
    expect(button(/^Fourth/)).toBeVisible();
    await user.click(button(/^Alpha/));
    await user.type(screen.getByLabelText("Note"), " changed");
    await user.keyboard("{Escape}");
    expect(screen.getByText("note A")).toBeVisible();
  });

  it("inserts directly below the edited item, carries metadata and preserves the next group", async () => {
    const user = userEvent.setup();
    render(<Example grouped />);
    await user.click(button(/^Alpha/));
    await user.clear(screen.getByLabelText("Note"));
    await user.type(screen.getByLabelText("Note"), "Edited");
    await user.click(title());
    await user.keyboard("{Enter}Middle{Enter}{Escape}");
    const chapters = screen.getByRole("group", { name: "Test" }).querySelectorAll(":scope > [data-block]");
    expect(within(chapters[0] as HTMLElement).getByText("Edited")).toBeVisible();
    expect(chapters[0].textContent).toMatch(/Alpha.*Middle.*Beta/);
    expect(chapters[1].textContent).toContain("Gamma");
  });

  it("moves with the caret, leaves an empty group, and undoes the move", async () => {
    const user = userEvent.setup();
    render(<Example grouped />);
    await user.click(button(/^Gamma/));
    title().setSelectionRange(2, 2);
    await user.keyboard("{Control>}{Alt>}{ArrowUp}{/Alt}{/Control}");
    expect(title()).toHaveFocus();
    expect(title().selectionStart).toBe(2);
    expect(screen.getByText("Üres csoport")).toBeVisible();
    await user.keyboard("{Escape}");
    await user.click(button(/Vond vissza/));
    expect(screen.queryByText("Üres csoport")).toBeNull();
    expect(button(/^Gamma/)).toBeVisible();
  });

  it("creates a group on Enter and keeps it as the destination for rapid entry", async () => {
    const user = userEvent.setup();
    render(<Example grouped />);
    await user.click(button("Add group"));
    await user.keyboard("Third{Enter}One{Enter}Two{Enter}{Escape}");
    const last = button(/^Third/).closest("[data-block]")!;
    expect(last.textContent).toMatch(/Third.*One.*Two/);
    await user.click(button(/^Third/));
    expect(screen.queryByText("One")).toBeNull();
    await user.click(button(/^Third/));
    expect(button(/^Two/)).toBeVisible();
  });

  it("groups a selection in reading order and keeps emptied groups until undone", async () => {
    const user = userEvent.setup();
    render(<Example grouped />);
    button(/^Mozgatás · Gamma$/).focus();
    await user.keyboard("{Enter}");
    await user.click(button("Kijelölés"));
    await user.click(screen.getByRole("checkbox", { name: "Alpha" }));
    await user.click(button("Csoportba rendezés"));
    await user.keyboard("Collected{Enter}");
    expect(button(/^Collected/).closest("[data-block]")?.textContent).toMatch(/Alpha.*Gamma/);
    expect(screen.getByText("Üres csoport")).toBeVisible();
    await user.click(button(/Vond vissza/));
    expect(screen.queryByText("Collected")).toBeNull();
    expect(screen.queryByText("Üres csoport")).toBeNull();
  });
  it("asks before merging identical titles, then combines at the earlier position", async () => {
    const user = userEvent.setup();
    render(<Example grouped />);
    button(/^Mozgatás · Second$/).focus();
    await user.keyboard("{Enter}");
    await user.click(button("Átnevezés"));
    await user.keyboard("First{Enter}");
    expect(screen.getByRole("alert")).toBeVisible();
    await user.click(button("Összevonás"));
    expect(button(/^First/).closest("[data-block]")?.textContent).toMatch(/Alpha.*Beta.*Gamma/);
    expect(screen.queryByText("Second")).toBeNull();
  });
  it("keeps typed fields while moving an active row across groups", async () => {
    const user = userEvent.setup();
    render(<Example grouped />);
    await user.click(button(/^Gamma/));
    await user.type(screen.getByLabelText("Note"), "test");
    await user.click(title());
    await user.keyboard("{Control>}{Alt>}{ArrowUp}{/Alt}{/Control}");
    expect(title()).toHaveFocus();
    await user.keyboard("{Control>}{Alt>}{ArrowUp}{/Alt}{/Control}");
    expect(title()).toHaveFocus();
    await user.click(button("Kész"));
    expect(button(/^Gamma/).closest("[data-block]:has([data-heading])")?.textContent).toMatch(
      /First.*Beta.*Gamma.*test/,
    );
    expect(screen.getByText("Üres csoport")).toBeInTheDocument();
  });
  it("moves whole groups and steps across each side of a group boundary", () => {
    const list = [first, second];
    expect(moveRow(list, "x", { targetId: "y", side: "after" })).toEqual([second, first]);
    expect(moveRow(list, "x", { targetId: "c", side: "before" })).toBe(list);
    const between = moveRow(list, "b", adjacent(list, "b", 1)!);
    expect(between).toEqual([{ ...first, items: [a] }, b, second]);
    const inside = moveRow(between, "b", adjacent(between, "b", 1)!);
    expect(inside).toEqual([
      { ...first, items: [a] },
      { ...second, items: [b, c] },
    ]);
    expect(moveRow(inside, "b", { targetId: "a", side: "after" })).toEqual(list);
    expect(moveRow([first, { ...second, items: [] }], "b", { targetId: "y", side: "inside" })).toEqual([
      { ...first, items: [a] },
      { ...second, items: [b] },
    ]);
  });
});
