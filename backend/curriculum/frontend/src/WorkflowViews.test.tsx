import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Workflow } from "./WorkflowViews";
import * as api from "./api";

const outcome = "Az érzelmek befolyásolják a gondolatainkat.";
const target = "Tudja, hogyan befolyásolják az érzelmek a tanulást.";
const entity = {
  type: "unit", id: "city", name: "Az Érzelmek Városa", yearGroup: 5,
  strands: ["emotions"], learningOutcomes: [{ id: "lo-1", text: outcome }],
};
const doc = {
  curriculum: { id: "TEST", name: "Teszt" }, vocabularies: {},
  entities: [entity, { type: "strand", id: "emotions", name: "Az érzelmek számítanak", outcomes: [{ id: "k-1", text: target }] }],
};
function editor() {
  window.history.replaceState({}, "", "/?view=mapping&unit=city");
  vi.spyOn(api, "read").mockImplementation(async (path) =>
    path.includes("export/") ? doc : { revision: 3, data: { entity } },
  );
  const write = vi.spyOn(api, "write");
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Workflow code="TEST" editing view="mapping" pillar="" stage="" year="" go={vi.fn()} />
    </QueryClientProvider>,
  );
  return write;
}
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("lists every programme once with its modules in recorded order, including empty programmes", async () => {
  const programmes = ["eq", "gm"].flatMap((pillar) =>
    Array.from({ length: 8 }, (_, index) => ({
      type: "programme",
      id: `${pillar}-${index + 1}`,
      name: `${index + 1}. év`,
      yearGroups: [index + 1],
      strands: [pillar],
      units: pillar === "eq" && index === 0 ? ["second", "first"] : [],
    })),
  );
  programmes[0].yearGroups = [1, 2];
  vi.spyOn(api, "read").mockResolvedValue({
    ...doc,
    entities: [
      { type: "strand", id: "eq", name: "Érzelmi intelligencia", code: "EQ" },
      { type: "strand", id: "gm", name: "Growth mindset", code: "GM" },
      { type: "unit", id: "first", name: "Első modul", term: 1 },
      { type: "unit", id: "second", name: "Második modul", term: 2 },
      ...programmes,
    ],
  });
  window.history.replaceState({}, "", "/?view=programmes");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Workflow code="TEST" editing view="programmes" pillar="" stage="" year="" go={vi.fn()} />
    </QueryClientProvider>,
  );
  const links = await screen.findAllByRole("link");
  expect(links).toHaveLength(16);
  expect(links[0]).toHaveAttribute("href", "/curriculum/editor/TEST/programme/eq-1/?view=programmes");
  expect(links[15]).toHaveAttribute("href", "/curriculum/editor/TEST/programme/gm-8/?view=programmes");
  expect(links[0].closest("section")).toHaveTextContent("EQ");
  expect(links[1].closest("section")).toHaveTextContent("GM");
  const moduleButtons = Array.from(links[0].closest("section")!.querySelectorAll(".module-card > button:first-child"));
  expect(moduleButtons.map((button) => button.textContent)).toEqual(["Második modul", "Első modul"]);
});

describe("mapping save feedback", () => {
  it("distinguishes saving and saved inside the button, then returns to Save on another edit", async () => {
    const write = editor();
    let finish!: (value: api.Envelope<{ code: string }>) => void;
    write.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    const checkbox = await screen.findByRole("checkbox", { name: `Kapcsold a modulcélt ehhez: ${target}` });
    expect(screen.getByRole("button", { name: "Összerendelések mentése" })).toBeDisabled();
    fireEvent.click(checkbox);
    const save = screen.getByRole("button", { name: "Összerendelések mentése" });
    expect(save).toBeEnabled();
    fireEvent.click(save);
    const saving = screen.getByRole("button", { name: "Mentés…" });
    expect(saving).toBeDisabled();
    expect(saving).toHaveAttribute("aria-busy", "true");
    expect(saving).not.toHaveClass("disabled:opacity-100");
    await act(async () => { finish({ revision: 4, data: { code: "TEST" } }); });
    const saved = await screen.findByRole("button", { name: "Mentve" });
    expect(saved).toBeDisabled();
    expect(saved).toHaveAttribute("aria-busy", "false");
    expect(saved).toHaveClass("disabled:opacity-100");
    expect(screen.getByRole("status")).toBe(saved.firstElementChild);
    expect(screen.queryByText(/A lefedettség és a teendők frissültek/)).not.toBeInTheDocument();
    expect(write).toHaveBeenCalledWith("TEST/entities/unit/city/", "PUT", 3, {
      entity: { ...entity, learningOutcomes: [{ id: "lo-1", text: outcome, supports: ["strand/emotions#k-1"] }] },
    });
    fireEvent.click(checkbox);
    expect(screen.getByRole("button", { name: "Összerendelések mentése" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Mentve" })).not.toBeInTheDocument();
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("keeps a failed selection available to retry and never claims it was saved", async () => {
    const write = editor().mockRejectedValue(new Error("Nem sikerült a mentés."));
    const checkbox = await screen.findByRole("checkbox", { name: `Kapcsold a modulcélt ehhez: ${target}` });
    fireEvent.click(checkbox);
    fireEvent.click(screen.getByRole("button", { name: "Összerendelések mentése" }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Nem sikerült a mentés."));
    expect(checkbox).toBeChecked();
    expect(screen.getByRole("button", { name: "Összerendelések mentése" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Mentve" })).not.toBeInTheDocument();
    expect(screen.getByText("1 célhoz kapcsolódik")).toBeVisible();
    expect(write).toHaveBeenCalledTimes(1);
  });
});
