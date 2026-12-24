import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ImageFocusPicker } from "./image-focus-picker";

describe("image focus picker", () => {
  it("renders external focus and crop ratios without making an edit", () => {
    const change = vi.fn();
    const props = {
      label: "Borítókép",
      src: "test.jpg",
      alt: "Test kép",
      onChange: change,
      previews: [
        { label: "Asztali", aspectRatio: 16 / 9 },
        { label: "Mobil", aspectRatio: 4 / 3 },
      ],
    };
    const { rerender } = render(
      <ImageFocusPicker {...props} value={{ x: 20, y: 80 }} />,
    );
    expect(screen.getByRole("img", { name: "Asztali: Test kép" })).toHaveStyle({
      objectPosition: "20% 80%",
      aspectRatio: String(16 / 9),
    });
    expect(screen.getByRole("img", { name: "Mobil: Test kép" })).toHaveStyle({
      aspectRatio: String(4 / 3),
    });
    rerender(<ImageFocusPicker {...props} value={{ x: 70, y: 10 }} />);
    expect(screen.getByLabelText("Vízszintes fókusz (%)")).toHaveValue(70);
    expect(change).not.toHaveBeenCalled();
  });

  it("supports arrows, larger steps, bounds and resetting without submitting", async () => {
    const submit = vi.fn((event) => event.preventDefault());
    function Example() {
      const [value, setValue] = useState({ x: 98, y: 2 });
      return (
        <form onSubmit={submit}>
          <ImageFocusPicker
            label="Kép"
            src="test.jpg"
            alt="Test"
            value={value}
            onChange={setValue}
          />
        </form>
      );
    }
    render(<Example />);
    const user = userEvent.setup();
    screen.getByRole("button", { name: "Kép: fókuszpont beállítása" }).focus();
    await user.keyboard("{Shift>}{ArrowRight}{ArrowUp}{/Shift}");
    expect(screen.getByLabelText("Vízszintes fókusz (%)")).toHaveValue(100);
    expect(screen.getByLabelText("Függőleges fókusz (%)")).toHaveValue(0);
    await user.keyboard("{ArrowLeft}{ArrowDown}");
    expect(screen.getByLabelText("Vízszintes fókusz (%)")).toHaveValue(99);
    expect(screen.getByLabelText("Függőleges fókusz (%)")).toHaveValue(1);
    await user.keyboard("{Home}{Enter}");
    expect(screen.getByLabelText("Függőleges fókusz (%)")).toHaveValue(50);
    expect(submit).not.toHaveBeenCalled();
  });

  it("clamps numeric edits and ignores changes while disabled", () => {
    const change = vi.fn();
    const props = {
      label: "Kép",
      src: "test.jpg",
      alt: "Test",
      value: { x: 50, y: 50 },
      onChange: change,
    };
    const { rerender } = render(<ImageFocusPicker {...props} />);
    fireEvent.change(screen.getByLabelText("Vízszintes fókusz (%)"), {
      target: { value: "120" },
    });
    expect(change).toHaveBeenCalledWith({ x: 100, y: 50 });
    change.mockClear();
    rerender(<ImageFocusPicker {...props} disabled />);
    expect(screen.getByRole("button")).toBeDisabled();
    fireEvent.keyDown(screen.getByRole("button"), { key: "ArrowLeft" });
    fireEvent.change(screen.getByLabelText("Függőleges fókusz (%)"), {
      target: { value: "20" },
    });
    expect(change).not.toHaveBeenCalled();
  });
});
