import { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchSelect } from "./search-select";
import { RichTextEditor } from "./rich-text-editor";

const options = [
  { value: "1", label: "Test Ágnes" },
  { value: "2", label: "Test Zoltán" },
  { value: "3", label: "Test Őrmező" },
];

describe("searchable selection", () => {
  it("filters accents, selects with the keyboard, and does not submit its form", async () => {
    const submit = vi.fn((event) => event.preventDefault());
    function Example() {
      const [value, setValue] = useState<string | null>(null);
      return (
        <form onSubmit={submit}>
          <SearchSelect
            label="Iskola"
            options={options}
            value={value}
            onValueChange={setValue}
          />
          <button type="submit">Mentés</button>
        </form>
      );
    }
    const user = userEvent.setup();
    render(<Example />);
    const input = screen.getByRole("combobox", { name: "Iskola" });
    await user.type(input, "ormezo");
    expect(screen.getAllByRole("option")).toHaveLength(1);
    expect(screen.getByRole("option")).toHaveTextContent("Test Őrmező");
    await user.keyboard("{Enter}");
    expect(input).toHaveValue("Test Őrmező");
    expect(input).toHaveAttribute("aria-expanded", "false");
    expect(submit).not.toHaveBeenCalled();
    await user.click(input);
    expect(screen.getByRole("listbox")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await user.click(
      screen.getByRole("button", { name: "Töröld a választást: Iskola" }),
    );
    expect(input).toHaveValue("");
  });

  it("adds and removes multiple choices without modifier keys, and preserves them on escape", async () => {
    function Example() {
      const [value, setValue] = useState(["1"]);
      return (
        <SearchSelect
          label="Kezelők"
          options={options}
          value={value}
          multiple
          onValueChange={setValue}
        />
      );
    }
    const user = userEvent.setup();
    render(<Example />);
    const input = screen.getByRole("combobox", { name: "Kezelők" });
    await user.type(input, "zoltan");
    await user.click(screen.getByRole("option", { name: "Test Zoltán" }));
    expect(
      screen.getByRole("button", { name: "Távolítsd el: Test Ágnes" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Távolítsd el: Test Zoltán" }),
    ).toBeInTheDocument();
    await user.type(input, "nincs ilyen");
    expect(screen.getByText("Nincs találat.")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Távolítsd el: Test Ágnes" }),
    );
    expect(
      screen.queryByRole("button", { name: "Távolítsd el: Test Ágnes" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Távolítsd el: Test Zoltán" }),
    ).toBeInTheDocument();
  });

  it("requires an actual choice rather than a typed search", async () => {
    function Example() {
      const [value, setValue] = useState<string | null>(null);
      return (
        <SearchSelect
          label="Iskola"
          required
          options={options}
          value={value}
          onValueChange={setValue}
        />
      );
    }
    const user = userEvent.setup();
    render(<Example />);
    const input = screen.getByRole("combobox");
    await user.type(input, "ormezo");
    expect(input).toBeInvalid();
    await user.keyboard("{Enter}");
    expect(input).toBeValid();
  });

  it("does not offer a disabled picker", async () => {
    const changed = vi.fn();
    render(
      <SearchSelect
        label="Iskola"
        disabled
        options={options}
        value={null}
        onValueChange={changed}
      />,
    );
    await userEvent.click(screen.getByRole("combobox"));
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(changed).not.toHaveBeenCalled();
  });
});

describe("formatted text", () => {
  it("renders formatting and external values without changing the saved baseline", async () => {
    const change = vi.fn();
    const { rerender } = render(
      <RichTextEditor
        label="Leírás"
        value="<p>Test <strong>szöveg</strong></p>"
        onChange={change}
      />,
    );
    const editor = await screen.findByRole("textbox", { name: "Leírás" });
    expect(editor.querySelector("strong")).toHaveTextContent("szöveg");
    expect(change).not.toHaveBeenCalled();
    rerender(
      <RichTextEditor
        label="Leírás"
        value="<p>Másik tartalom</p>"
        onChange={change}
      />,
    );
    await waitFor(() => expect(editor).toHaveTextContent("Másik tartalom"));
    expect(change).not.toHaveBeenCalled();
    rerender(
      <RichTextEditor
        label="Leírás"
        value="<p>Másik tartalom</p>"
        onChange={change}
        disabled
      />,
    );
    expect(editor).toHaveAttribute("contenteditable", "false");
    expect(screen.getByRole("button", { name: "Félkövér" })).toBeDisabled();
  });

  it("shows a read-only preview and refuses executable markup", async () => {
    render(
      <RichTextEditor
        label="Előnézet"
        value={
          '<p onclick="bad()">Test</p><script>bad()</script><a href="javascript:bad()">Link</a>'
        }
        readOnly
      />,
    );
    const preview = await screen.findByRole("textbox", { name: "Előnézet" });
    expect(preview).toHaveAttribute("contenteditable", "false");
    expect(preview.querySelector("script")).toBeNull();
    expect(preview.querySelector("[onclick]")).toBeNull();
    expect(preview.querySelector('a[href^="javascript:"]')).toBeNull();
    expect(screen.queryByRole("toolbar")).not.toBeInTheDocument();
  });
});
