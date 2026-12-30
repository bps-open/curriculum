import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppFrame,
  DropdownMenuItem,
  LabelsProvider,
  PublishBar,
  PublishBarSlot,
  SaveStatus,
  SplitButton,
  useAutosave,
  type PublishState,
} from "./index";

const handlers = () => ({
  onPublish: vi.fn(),
  onPreview: vi.fn(),
  onDiscard: vi.fn(),
  onChangeAudience: vi.fn(),
  onUnpublish: vi.fn(),
});
const arrow = () => screen.getByRole("button", { name: "További közzétételi műveletek" });

describe("PublishBar", () => {
  const draftMenu = ["Előnézet", "Piszkozat elvetése…", "Közzététel visszavonása…"];
  const waiting = "Közzé nem tett módosítások";
  it.each<[PublishState, boolean, string, string | null, string, boolean, string[]]>([
    ["published", true, "Mentve", null, "Közzétéve", false, ["Közönség módosítása…", "Közzététel visszavonása…"]],
    ["saving", true, "Mentés…", waiting, "Közzététel…", true, draftMenu],
    ["draft", true, "Mentve", waiting, "Közzététel…", true, draftMenu],
    ["draft", false, "Mentve", "Még nincs közzétéve", "Közzététel…", true, ["Előnézet"]],
    ["paused", true, "A mentés szünetel", waiting, "Közzététel…", false, draftMenu],
    ["failed", true, "Nincs elmentve", waiting, "Közzététel…", false, draftMenu],
  ])("%s (published before: %s)", async (state, hasPublished, saving, badge, main, enabled, menu) => {
    const on = handlers();
    render(
      <PublishBar state={state} hasPublished={hasPublished} {...on} />,
    );
    expect(screen.getByRole("status").textContent).toBe(saving);
    expect(screen.queryByText(/^(Közzé nem tett|Még nincs)/)?.textContent ?? null).toBe(badge);
    const button = screen.getByRole("button", { name: main });
    await userEvent.click(button);
    expect(on.onPublish).toHaveBeenCalledTimes(enabled ? 1 : 0);
    expect(button.hasAttribute("disabled")).toBe(!enabled);
    expect(screen.queryAllByRole("alert")).toHaveLength(state === "paused" || state === "failed" ? 1 : 0);
    await userEvent.click(arrow());
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(menu);
    for (const item of screen.getAllByRole("menuitem").slice(1))
      expect(item).toHaveClass("text-destructive");
    expect(screen.queryAllByRole("separator")).toHaveLength(menu.length > 1 ? 1 : 0);
  });

  it("works from the keyboard and gives the focus back", async () => {
    const on = handlers();
    render(<PublishBar state="published" hasPublished {...on} />);
    arrow().focus();
    await userEvent.keyboard("{Enter}");
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Közzététel visszavonása…" })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(arrow()).toHaveFocus();
    await userEvent.keyboard("{Enter}{ArrowDown}{Enter}");
    expect(on.onUnpublish).toHaveBeenCalledOnce();
  });

  it("shows only what the application handles", async () => {
    const undo = vi.fn();
    render(
      <PublishBar state="failed" hasPublished={undefined} item="Test foglalkozás" message="Nincs internet."
        notice="Test Anna is megnyitotta" onPublish={() => {}} onUndo={undo} onRedo={() => {}} canRedo={false} />,
    );
    expect(screen.queryByRole("button", { name: "További közzétételi műveletek" })).toBeNull();
    const bar = screen.getByRole("region", { name: "Mentés és közzététel" });
    expect(bar).toHaveTextContent(/^Test foglalkozásNincs elmentveKözzététel…/);
    expect(screen.getByText("Test Anna is megnyitotta")).toHaveRole("status");
    expect(screen.getByRole("alert")).toHaveTextContent("Nincs internet.");
    await userEvent.click(screen.getByRole("button", { name: "Vond vissza" }));
    expect(undo).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Állítsd vissza" })).toBeDisabled();
  });

  it("stands in the header of the frame, in English too", () => {
    render(
      <LabelsProvider language="en">
        <AppFrame layout="workspace" primaryNavigation={null} header={<PublishBarSlot />}>
          <PublishBar state="draft" hasPublished onPublish={() => {}}
            savedAt={new Date(Date.now() - 5 * 60_000)} />
        </AppFrame>
      </LabelsProvider>,
    );
    expect(screen.getByRole("banner")).toHaveTextContent(/Saved· 5 min ago.*Unpublished changes/);
    expect(screen.getByRole("main")).toBeEmptyDOMElement();
    expect(screen.getByRole("button", { name: "Publish…" })).toBeEnabled();
  });
});

describe("SaveStatus", () => {
  const now = new Date(2026, 11, 29, 14, 0);
  beforeEach(() => vi.useFakeTimers({ now }));
  afterEach(() => vi.useRealTimers());
  const ago = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

  it.each([
    [-1, "· most"],
    [0.9, "· most"],
    [3, "· 3 perce"],
    [59, "· 59 perce"],
    [125, "· 2 órája"],
    [24 * 60 - 2, "· 23 órája"],
    [24 * 60, "· dec. 28., 14:00"],
    [365 * 24 * 60, "· 2025. dec. 29., 14:00"],
  ])("saved %s minutes ago: %s", (minutes, text) => {
    render(<SaveStatus status="saved" savedAt={ago(minutes)} />);
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/^Mentve$/);
  });

  it("keeps the time fresh without announcing it", () => {
    render(<SaveStatus status="saved" savedAt={now} />);
    act(() => vi.advanceTimersByTime(3 * 60_000));
    const time = screen.getByText("· 3 perce");
    expect(screen.getByRole("status")).not.toContainElement(time);
    expect(screen.getByTitle("Utolsó mentés: 2026. dec. 29., 14:00")).toBeInTheDocument();
  });

  it("claims a save only when there is one", () => {
    const { rerender } = render(<SaveStatus status="saving" savedAt={now} />);
    expect(screen.getByRole("status")).toHaveTextContent("Mentés…");
    rerender(<SaveStatus status="paused" savedAt={now} />);
    expect(screen.getByRole("status")).toHaveTextContent("A mentés szünetel");
    rerender(<SaveStatus status="failed" savedAt={now} />);
    expect(screen.getByRole("status")).toHaveTextContent("Nincs elmentve");
    expect(screen.queryByText(/most|Utolsó mentés/)).toBeNull();
    rerender(<SaveStatus status="saved" savedAt={null} />);
    act(() => vi.advanceTimersByTime(600));
    expect(screen.getByRole("status").parentElement).toHaveTextContent(/^Mentve$/);
  });

  it("shows a quick save long enough to be read, a failure at once", () => {
    const { rerender } = render(<SaveStatus status="saved" />);
    const status = screen.getByRole("status");
    rerender(<SaveStatus status="saving" />);
    act(() => vi.advanceTimersByTime(100));
    rerender(<SaveStatus status="saved" />);
    act(() => vi.advanceTimersByTime(499));
    expect(status).toHaveTextContent("Mentés…");
    act(() => vi.advanceTimersByTime(1));
    expect(status).toHaveTextContent("Mentve");
    rerender(<SaveStatus status="saving" />);
    act(() => vi.advanceTimersByTime(100));
    rerender(<SaveStatus status="failed" />);
    expect(status).toHaveTextContent("Nincs elmentve");
  });
});

it("SplitButton keeps its menu while the main action is disabled", async () => {
  const choose = vi.fn();
  render(
    <SplitButton disabled menu={<DropdownMenuItem onSelect={choose}>Küldés később…</DropdownMenuItem>}>
      Elküldve
    </SplitButton>,
  );
  expect(screen.getByRole("button", { name: "Elküldve" })).toBeDisabled();
  await userEvent.click(screen.getByRole("button", { name: "További műveletek" }));
  await userEvent.click(screen.getByRole("menuitem", { name: "Küldés később…" }));
  expect(choose).toHaveBeenCalledOnce();
});

describe("useAutosave", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
  /** A save the test finishes by hand. */
  function setup(initial = "a") {
    const calls: { value: string; ok: () => void; fail: (error?: unknown) => void }[] = [];
    const save = (value: string) =>
      new Promise<void>((ok, fail) => calls.push({ value, ok, fail }));
    const hook = renderHook(
      ({ value, paused }: { value: string; paused?: boolean }) =>
        useAutosave({ value, paused, save, isConflict: (error) => error === "conflict" }),
      { initialProps: { value: initial } as { value: string; paused?: boolean } },
    );
    const settle = (index: number, how: "ok" | "fail", error?: unknown) =>
      act(async () => calls[index][how](error));
    return { calls, settle, ...hook };
  }

  it("saves once, 1.5 s after the last change", async () => {
    const { calls, settle, rerender, result } = setup();
    await pass(5000);
    expect(calls).toHaveLength(0);
    expect(result.current).toMatchObject({ status: "saved", dirty: false });
    rerender({ value: "ab" });
    expect(result.current).toMatchObject({ status: "saving", dirty: true });
    await pass(1000);
    rerender({ value: "abc" });
    await pass(1499);
    expect(calls).toHaveLength(0);
    await pass(1);
    expect(calls.map(({ value }) => value)).toEqual(["abc"]);
    await settle(0, "ok");
    expect(result.current).toMatchObject({ status: "saved", dirty: false });
  });

  it("knows when the draft was last saved", async () => {
    const { calls, settle, rerender, result } = setup();
    expect(result.current.savedAt).toBeNull();
    const save = () => Promise.resolve();
    const opened = renderHook(() =>
      useAutosave({ value: "a", save, savedAt: "2026-12-28T13:02:00Z" }),
    );
    expect(opened.result.current.savedAt).toEqual(new Date("2026-12-28T13:02:00Z"));
    rerender({ value: "b" });
    await pass(1500);
    await settle(0, "fail");
    expect(result.current.savedAt).toBeNull();
    await pass(3000);
    expect(calls).toHaveLength(2);
    await settle(1, "ok");
    expect(result.current.savedAt).toEqual(new Date());
  });

  it("runs one save at a time and saves later changes after it", async () => {
    const { calls, settle, rerender, result } = setup();
    rerender({ value: "b" });
    await pass(1500);
    rerender({ value: "c" });
    await pass(10_000);
    expect(calls).toHaveLength(1);
    await settle(0, "ok");
    expect(result.current.dirty).toBe(true);
    await pass(1500);
    expect(calls.map(({ value }) => value)).toEqual(["b", "c"]);
  });

  it("saves the original again when the text is reverted during a save", async () => {
    const { calls, settle, rerender } = setup();
    rerender({ value: "b" });
    await pass(1500);
    rerender({ value: "a" });
    await settle(0, "ok");
    await pass(1500);
    expect(calls.map(({ value }) => value)).toEqual(["b", "a"]);
  });

  it("retries a failed save with a growing delay, typing does not postpone it", async () => {
    const { calls, settle, rerender, result } = setup();
    rerender({ value: "b" });
    await pass(1500);
    await settle(0, "fail");
    expect(result.current).toMatchObject({ status: "failed", dirty: true });
    await pass(2000);
    rerender({ value: "bc" });
    await pass(999);
    expect(calls).toHaveLength(1);
    await pass(1);
    expect(calls[1].value).toBe("bc");
    await settle(1, "fail");
    await pass(5999);
    expect(calls).toHaveLength(2);
    await pass(1);
    expect(calls).toHaveLength(3);
    await settle(2, "ok");
    expect(result.current.status).toBe("saved");
  });

  it("stops at a conflict until the server's version is known", async () => {
    const { calls, settle, rerender, result } = setup();
    rerender({ value: "b" });
    await pass(1500);
    await settle(0, "fail", "conflict");
    expect(result.current).toMatchObject({ status: "paused", dirty: true });
    rerender({ value: "bc" });
    await pass(120_000);
    expect(await result.current.flush()).toBe(false);
    expect(calls).toHaveLength(1);
    act(() => result.current.markSaved("other"));
    await pass(1500);
    expect(calls[1].value).toBe("bc");
    await settle(1, "ok");
    act(() => result.current.markSaved("d"));
    rerender({ value: "d" });
    await pass(5000);
    expect(calls).toHaveLength(2);
    expect(result.current.status).toBe("saved");
  });

  it("pauses while the application asks for it", async () => {
    const { calls, rerender, result } = setup();
    rerender({ value: "b", paused: true });
    await pass(5000);
    expect(calls).toHaveLength(0);
    expect(result.current.status).toBe("paused");
    rerender({ value: "b" });
    await pass(1500);
    expect(calls).toHaveLength(1);
  });

  it("flush waits for the running save and the newest text", async () => {
    const { calls, settle, rerender, result } = setup();
    expect(await result.current.flush()).toBe(true);
    rerender({ value: "b" });
    await pass(1500);
    rerender({ value: "c" });
    const done = vi.fn();
    void result.current.flush().then(done);
    await settle(0, "ok");
    expect(calls.map(({ value }) => value)).toEqual(["b", "c"]);
    expect(done).not.toHaveBeenCalled();
    await settle(1, "ok");
    expect(done).toHaveBeenCalledWith(true);
    rerender({ value: "d" });
    const failed = vi.fn();
    void result.current.flush().then(failed);
    await pass(0);
    await settle(2, "fail");
    expect(failed).toHaveBeenCalledWith(false);
  });

  it("saves at once on Cmd/Ctrl+S and keeps the browser's own dialog away", async () => {
    const { calls, rerender } = setup();
    rerender({ value: "b" });
    let allowed = true;
    await act(async () => {
      allowed = fireEvent.keyDown(document, { key: "s", metaKey: true });
    });
    expect(allowed).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it("does not save after the page is gone", async () => {
    const { calls, rerender, unmount } = setup();
    rerender({ value: "b" });
    unmount();
    await pass(5000);
    expect(calls).toHaveLength(0);
  });
});
