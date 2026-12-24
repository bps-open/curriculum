import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  AdminFormPage,
  Badge,
  DateTimeField,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FormSection,
  ImageUpload,
  Input,
  ReadOnlyField,
  SaveBar,
  StatusBadge,
  Switch,
  formatWallTime,
  parseWallTime,
} from "./index";

describe("Field", () => {
  it("wires label, help and error to the control", () => {
    const { rerender } = render(
      <Field label="Létszámkorlát" optional help="Üresen nincs korlát.">
        <Input inputMode="numeric" />
      </Field>,
    );
    const input = screen.getByRole("textbox", { name: "Létszámkorlát (nem kötelező)" });
    expect(input).toHaveAccessibleDescription("Üresen nincs korlát.");
    expect(input).not.toHaveAttribute("aria-invalid");
    rerender(
      <Field label="Létszámkorlát" optional help="Üresen nincs korlát." error="Pozitív egész számot adj meg.">
        <Input inputMode="numeric" />
      </Field>,
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Pozitív egész számot adj meg.");
  });

  it("keeps the implicit label form", () => {
    render(
      <Field>
        Név
        <Input />
      </Field>,
    );
    expect(screen.getByRole("textbox", { name: "Név" })).toBeInTheDocument();
  });
});

describe("DateTimeField", () => {
  it("formats and parses Hungarian wall times", () => {
    expect(formatWallTime("2026-11-19T18:00")).toBe("2026. 11. 19. 18:00");
    expect(formatWallTime("2026-11-19")).toBe("2026. 11. 19.");
    expect(parseWallTime("2026. 11. 19. 18:00", true)).toBe("2026-11-19T18:00");
    expect(parseWallTime("2026.1.5 9:05", true)).toBe("2026-01-05T09:05");
    expect(parseWallTime("2026. 02. 30. 10:00", true)).toBeNull();
    expect(parseWallTime("2026. 11. 19.", true)).toBeNull();
    expect(parseWallTime("2026. 11. 19.", false)).toBe("2026-11-19");
  });

  it("commits typed text on blur, reverts invalid text and picks days in the calendar", async () => {
    const user = userEvent.setup();
    function Example() {
      const [value, setValue] = useState("2026-11-19T18:00");
      return (
        <>
          <Field label="Kezdés">
            <DateTimeField value={value} onChange={setValue} />
          </Field>
          <output>{value}</output>
        </>
      );
    }
    render(<Example />);
    const input = screen.getByRole("textbox", { name: "Kezdés" });
    expect(input).toHaveValue("2026. 11. 19. 18:00");
    await user.clear(input);
    await user.type(input, "2026. 11. 26. 17:30");
    await user.tab();
    expect(screen.getByText("2026-11-26T17:30")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "holnap");
    await user.tab();
    expect(input).toHaveValue("2026. 11. 26. 17:30");

    await user.click(screen.getByRole("button", { name: "Naptár megnyitása" }));
    await user.click(screen.getByRole("button", { name: "2026. november 27." }));
    expect(screen.getByText("2026-11-27T17:30")).toBeInTheDocument();
    await user.selectOptions(screen.getByRole("combobox", { name: "Óra" }), "09");
    expect(screen.getByText("2026-11-27T09:30")).toBeInTheDocument();
  });
});

describe("SaveBar", () => {
  it("enables Mentés only with a change and says the state", async () => {
    const save = vi.fn();
    const { rerender } = render(<SaveBar dirty={false} onCancel={() => {}} onSave={save} />);
    expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled();
    rerender(<SaveBar dirty onCancel={() => {}} onSave={save} />);
    expect(screen.getByRole("status")).toHaveTextContent("Van mentetlen változás.");
    await userEvent.click(screen.getByRole("button", { name: "Mentés" }));
    expect(save).toHaveBeenCalledOnce();
    rerender(<SaveBar dirty saving onCancel={() => {}} onSave={save} />);
    expect(screen.getAllByText("Mentés…")).toHaveLength(2);
    rerender(<SaveBar dirty={false} saved onCancel={() => {}} onSave={save} />);
    expect(screen.getByRole("status")).toHaveTextContent("Minden változás mentve.");
  });
});

describe("admin form page", () => {
  it("lays out the sections, the side panel and the save bar", () => {
    render(
      <AdminFormPage
        header={<h1>Test esemény</h1>}
        aside={<ReadOnlyField label="Visszaigazolás előnézete" value={<p>Köszönjük!</p>} />}
        saveBar={<SaveBar dirty={false} onCancel={() => {}} />}
      >
        <FormSection title="Név és leírás">
          <Field label="Név">
            <Input defaultValue="Test" />
          </Field>
        </FormSection>
      </AdminFormPage>,
    );
    expect(screen.getByRole("heading", { name: "Név és leírás" })).toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Oldalpanel" })).toHaveTextContent(
      "Köszönjük!",
    );
    expect(screen.getByRole("group", { name: "Visszaigazolás előnézete" })).toBeInTheDocument();
  });
});

describe("controls", () => {
  it("switch toggles at once", async () => {
    const change = vi.fn();
    render(<Switch label="Tömör" onCheckedChange={change} />);
    await userEvent.click(screen.getByText("Tömör"));
    expect(change).toHaveBeenCalledWith(true);
    expect(screen.getByRole("switch", { name: "Tömör" })).toBeChecked();
  });

  it("status badge and badge have no red primary", () => {
    render(
      <>
        <StatusBadge tone="warning">Megtelt</StatusBadge>
        <Badge variant="warning">Késik</Badge>
      </>,
    );
    expect(screen.getByText("Megtelt")).toHaveClass("bg-warning-muted");
    expect(screen.getByText("Megtelt").querySelector("svg")).not.toBeNull();
  });

  it("dropdown menu lists actions with the destructive one last", async () => {
    const remove = vi.fn();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger>További</DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem>Program szerkesztése</DropdownMenuItem>
          <DropdownMenuItem disabled disabledReason="Nincs jogod hozzá">
            Szervezés átadása…
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem destructive onSelect={remove}>
            Törlés…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    await userEvent.click(screen.getByRole("button", { name: "További" }));
    const items = screen.getAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "Program szerkesztése",
      "Szervezés átadása…Nincs jogod hozzá",
      "Törlés…",
    ]);
    expect(items[1]).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(items[2]);
    expect(remove).toHaveBeenCalled();
  });

  it("image upload shows the empty state, then the focus marker and alt text", () => {
    const focus = vi.fn();
    const select = vi.fn();
    const props = {
      focus: { x: 50, y: 40 },
      onFocusChange: focus,
      alt: "",
      onAltChange: () => {},
      onSelectFile: select,
      onRemove: () => {},
    };
    const { rerender } = render(<ImageUpload {...props} src={null} />);
    expect(screen.getByText("Még nincs borítókép.")).toBeInTheDocument();
    expect(screen.queryByRole("slider")).not.toBeInTheDocument();
    const file = new File(["x"], "test.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText("Kép választása"), { target: { files: [file] } });
    expect(select).toHaveBeenCalledWith(file);

    rerender(<ImageUpload {...props} src="test.jpg" fileName="test.jpg" />);
    const marker = screen.getByRole("slider", { name: "Fókuszpont" });
    expect(marker).toHaveAttribute("aria-valuetext", "50% vízszintesen, 40% függőlegesen");
    expect(marker).toHaveAccessibleDescription(
      "A fókuszpontot a képen állítod: kattints vagy húzd a jelet.",
    );
    expect(screen.queryByRole("slider", { name: "Függőleges fókusz" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Képleírás (alternatív szöveg)" })).toBeInTheDocument();
    fireEvent.keyDown(marker, { key: "ArrowRight" });
    expect(focus).toHaveBeenCalledWith({ x: 55, y: 40 });
  });
});
