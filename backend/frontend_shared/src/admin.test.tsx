import { useState } from "react";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ActionDialog,
  AppFrame,
  DataTable,
  DensityToggle,
  DescriptionList,
  FileListField,
  FilterBar,
  FilterSheet,
  LabelsProvider,
  HistoryList,
  Pagination,
  ReasonField,
  SearchInput,
  Input,
  ToastProvider,
  useTableDensity,
  useToast,
  type DataTableSort,
} from "./index";

type Row = { id: number; name: string; amount: number };
const rows: Row[] = [
  { id: 1, name: "Test Anna", amount: 125000 },
  { id: 2, name: "Test Bence", amount: 98000 },
];

// A plain in-memory Storage: the test environment's own localStorage is not usable.
function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => void values.delete(key),
    setItem: (key, value) => void values.set(key, String(value)),
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", memoryStorage());
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Table({ onSort }: { onSort: (sort: DataTableSort) => void }) {
  const [density, setDensity] = useTableDensity("test-list");
  return (
    <>
      <DensityToggle density={density} onDensityChange={setDensity} />
      <DataTable
        label="Kötelezettségek"
        rows={rows}
        getRowId={(row) => row.id}
        density={density}
        sort={{ id: "name", direction: "asc" }}
        onSortChange={onSort}
        columns={[
          {
            id: "name",
            header: "Név",
            sortable: true,
            cell: (row) => row.name,
          },
          {
            id: "amount",
            header: "Összeg",
            align: "end",
            cell: (row) => row.amount,
          },
        ]}
        empty="Nincs ilyen találat."
        mobile={{ title: (row) => row.name }}
      />
    </>
  );
}

it("translates the open filter dialog and preserves consumer text and focus", async () => {
  const filters = (language: "hu" | "en") => (
    <LabelsProvider language={language}>
      <FilterSheet open onOpenChange={() => {}} onApply={() => {}} onReset={() => {}}>
        <Input aria-label="Subject" />
      </FilterSheet>
    </LabelsProvider>
  );
  const { rerender } = render(filters("hu"));
  const input = screen.getByRole("textbox", { name: "Subject" });
  await userEvent.type(input, "Test");
  expect(screen.getByRole("button", { name: "Alkalmazás" })).toBeVisible();
  rerender(filters("en"));
  const dialog = screen.getByRole("dialog", { name: "Filters" });
  for (const name of ["Apply", "Reset", "Close"]) {
    expect(within(dialog).getByRole("button", { name })).toBeVisible();
  }
  expect(input).toHaveFocus();
  expect(input).toHaveValue("Test");
});

describe("admin components", () => {
  it("switches the selected files, size, removal and history links to English", () => {
    const file = new File([new Uint8Array(1572864)], "test.pdf");
    render(
      <LabelsProvider language="en">
        <FileListField label="Documents" files={[file]} onChange={() => {}} />
        <HistoryList entries={[{
          id: 1, title: "Submitted", meta: "Today",
          attachments: [{ id: 1, name: file.name, href: "/test.pdf" }],
        }]} />
      </LabelsProvider>,
    );
    expect(screen.getByRole("list", { name: "Selected files" })).toHaveTextContent("1.5 MB");
    expect(screen.getByRole("button", { name: "Remove test.pdf" })).toBeEnabled();
    expect(screen.getByRole("list", { name: "Attachments" })).toContainElement(screen.getByRole("link", { name: file.name }));
  });

  it("sorts by server-sortable columns and remembers the compact density", async () => {
    const user = userEvent.setup();
    const onSort = vi.fn();
    const { unmount } = render(<Table onSort={onSort} />);
    const table = screen.getByRole("region", { name: "Kötelezettségek" });

    expect(
      within(table).getByRole("columnheader", { name: /Név/ }),
    ).toHaveAttribute("aria-sort", "ascending");
    await user.click(within(table).getByRole("button", { name: "Név" }));
    expect(onSort).toHaveBeenCalledWith({ id: "name", direction: "desc" });
    expect(
      within(table).getByRole("columnheader", { name: "Összeg" }),
    ).not.toContainHTML("button");

    await user.click(screen.getByRole("switch", { name: "Tömör" }));
    expect(table.parentElement).toHaveAttribute("data-density", "compact");
    unmount();
    render(<Table onSort={onSort} />);
    expect(screen.getByRole("switch", { name: "Tömör" })).toBeChecked();
  });

  it("shows the empty state in the table body", () => {
    render(
      <DataTable
        label="Lista"
        rows={[] as Row[]}
        getRowId={(row) => row.id}
        columns={[{ id: "name", header: "Név", cell: (row) => row.name }]}
        empty="Nincs ilyen találat."
        mobile={{ title: (row) => row.name }}
      />,
    );
    const table = screen.getByRole("region", { name: "Lista" });
    expect(within(table).getByText("Nincs ilyen találat.")).toBeInTheDocument();
  });

  it("pages with a range label and disabled ends", async () => {
    const user = userEvent.setup();
    const onPage = vi.fn();
    const onSize = vi.fn();
    render(
      <Pagination
        page={1}
        pageSize={50}
        total={1234}
        onPageChange={onPage}
        onPageSizeChange={onSize}
      />,
    );
    expect(screen.getByText(/^1–50 \/ 1\s234$/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Előző oldal" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Következő oldal" }));
    expect(onPage).toHaveBeenCalledWith(2);
    await user.selectOptions(screen.getByRole("combobox"), "100");
    expect(onSize).toHaveBeenCalledWith(100);
  });

  it("searches after a pause or on Enter, and removes filter chips", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const onSearch = vi.fn();
    const onRemove = vi.fn();
    const onClear = vi.fn();
    render(
      <FilterBar
        search={<SearchInput label="Keresés" value="" onSearch={onSearch} />}
        filterCount={1}
        onOpenFilters={() => {}}
        chips={[{ key: "fmh", label: "FMH: igen", onRemove }]}
        onClearAll={onClear}
      />,
    );
    await user.type(screen.getByRole("searchbox", { name: "Keresés" }), "anna");
    expect(onSearch).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(300));
    expect(onSearch).toHaveBeenLastCalledWith("anna");

    expect(screen.getByRole("button", { name: /Szűrők/ })).toHaveTextContent(
      "1",
    );
    await user.click(
      screen.getByRole("button", { name: "Szűrő törlése: FMH: igen" }),
    );
    expect(onRemove).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Összes törlése" }));
    expect(onClear).toHaveBeenCalled();
  });

  it("writes a dash for empty values and lists history with reasons", () => {
    render(
      <>
        <DescriptionList
          items={[
            { label: "Típus", value: "F1" },
            { label: "Megjegyzés", value: "" },
          ]}
        />
        <HistoryList
          entries={[
            {
              id: 1,
              title: "Határidő módosítva",
              meta: "Test Dóra · 2026. október 29.",
              reason: "Részletfizetés",
              attachments: [
                {
                  id: 3,
                  name: "kerelem.pdf",
                  href: "/api/v2/payment-demands/7/attachments/3/",
                },
              ],
            },
          ]}
        />
        <HistoryList entries={[]} />
      </>,
    );
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByText("Részletfizetés").tagName).toBe("BLOCKQUOTE");
    expect(screen.getByText("Még nincs előzmény.")).toBeInTheDocument();
    const attachments = screen.getByRole("list", { name: "Csatolmányok" });
    expect(
      within(attachments).getByRole("link", { name: "kerelem.pdf" }),
    ).toHaveAttribute("href", "/api/v2/payment-demands/7/attachments/3/");
  });

  it("adds picked files to the list and removes them one by one", async () => {
    const user = userEvent.setup();
    function Picker() {
      const [files, setFiles] = useState<File[]>([]);
      return (
        <FileListField
          label="Csatolmányok"
          files={files}
          onChange={setFiles}
          optional
        />
      );
    }
    render(<Picker />);

    const input = screen.getByLabelText(/Csatolmányok/);
    await user.upload(
      input,
      new File(["a"], "kerelem.pdf", { type: "application/pdf" }),
    );
    await user.upload(input, new File(["bb"], "level.eml"));
    const chosen = screen.getByRole("list", { name: "Kiválasztott fájlok" });
    expect(
      within(chosen)
        .getAllByRole("listitem")
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringContaining("kerelem.pdf"),
      expect.stringContaining("level.eml"),
    ]);

    await user.click(
      screen.getByRole("button", { name: "kerelem.pdf eltávolítása" }),
    );
    expect(within(chosen).getAllByRole("listitem")).toHaveLength(1);
    expect(within(chosen).getByText(/level\.eml/)).toBeInTheDocument();
  });

  it("confirms an action with a reason and asks before dropping typed text", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    function Dialog() {
      const [open, setOpen] = useState(true);
      const [reason, setReason] = useState("");
      return (
        <ActionDialog
          open={open}
          onOpenChange={setOpen}
          title="Határidő módosítása"
          confirmLabel="Módosítás"
          dirty={reason !== ""}
          onConfirm={() => onConfirm(reason)}
        >
          <ReasonField value={reason} onChange={setReason} />
        </ActionDialog>
      );
    }
    render(<Dialog />);
    const dialog = screen.getByRole("dialog", { name: "Határidő módosítása" });
    expect(
      within(dialog).getByText("Bekerül az előzményekbe."),
    ).toBeInTheDocument();
    await user.type(
      within(dialog).getByRole("textbox", { name: /Indoklás/ }),
      "Kérés",
    );

    await user.keyboard("{Escape}");
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Módosítás" }));
    expect(onConfirm).toHaveBeenCalledWith("Kérés");
  });

  it("does not submit a disabled confirmation through Enter", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const { rerender } = render(
      <ActionDialog
        open
        title="Mentés"
        confirmLabel="Mentsd"
        confirmDisabled
        onOpenChange={() => {}}
        onConfirm={onConfirm}
      >
        <Input aria-label="Név" />
      </ActionDialog>,
    );
    await user.click(screen.getByRole("textbox", { name: "Név" }));
    await user.keyboard("{Enter}");
    expect(screen.getByRole("button", { name: "Mentsd" })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
    rerender(
      <ActionDialog
        open
        title="Mentés"
        confirmLabel="Mentsd"
        onOpenChange={() => {}}
        onConfirm={onConfirm}
      >
        <Input aria-label="Név" />
      </ActionDialog>,
    );
    await user.click(screen.getByRole("button", { name: "Mentsd" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("shows a toast that goes away and an error that stays", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    function Trigger() {
      const toast = useToast();
      return (
        <>
          <button onClick={() => toast({ message: "Mentve." })}>Siker</button>
          <button
            onClick={() => toast({ kind: "error", message: "Nem sikerült." })}
          >
            Hiba
          </button>
        </>
      );
    }
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Siker" }));
    await user.click(screen.getByRole("button", { name: "Hiba" }));
    expect(screen.getByRole("status")).toHaveTextContent("Mentve.");
    act(() => vi.advanceTimersByTime(6000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Nem sikerült.");
    await user.click(screen.getByRole("button", { name: "Bezárás" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("lets admin pages use the full width beside the navigation", () => {
    const { container } = render(
      <AppFrame primaryNavigation={<nav />} width="full">
        <p>Tartalom</p>
      </AppFrame>,
    );
    const content = screen.getByText("Tartalom").parentElement!;
    expect(content.className).toContain("md:max-w-none");
    expect(content.className).toContain("md:mx-0");
    expect(container.firstElementChild).toBeTruthy();
  });
});
