import { InlineEditContext } from "./SchemaForm";
import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "./api";
import { Content } from "./Content";
import * as router from "./router";

const doc = {
  curriculum: { name: "Test kurikulum" },
  vocabularies: {},
  entities: [
    {
      type: "strand",
      id: "eq",
      name: "Test pillér",
      stageOutcomes: [
        { stage: "S1", outcomes: [{ id: "s-1", text: "Test cél" }] },
      ],
    },
    { type: "tool", id: "kor", name: "Test kör", summary: "Test leírás" },
  ],
};
const body =
  "Nyitás: [[tool/kor]], [[strand/eq#s-1]], [[tool/nincs]].\n\n* eredeti lista\n";

const descriptions = {
  type: "array",
  items: { type: "object", properties: { description: { type: "string" } } },
};

function open(type: string, text = body, more = {}) {
  const entity = { type, id: "a", name: "Test elem", body: text, ...more };
  const read = vi.spyOn(api, "read").mockImplementation(async (path) => {
    if (path.includes("/export/json/")) return doc as any;
    if (path.includes("/entities/?"))
      return {
        results: [
          {
            reference: "strand/eq#s-1",
            type: "outcome",
            name: "Test cél",
            snippet: "Test pillér",
          },
        ],
      } as any;
    return { revision: 2, data: { entity, backlinks: [] } } as any;
  });
  const write = vi
    .spyOn(api, "write")
    .mockResolvedValue({ revision: 3, data: { code: "TEST-CUR" } });
  const name = type.charAt(0).toUpperCase() + type.slice(1);
  render(
    <InlineEditContext.Provider value={false}>
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <Content
          code="TEST-CUR"
          kind={type}
          slug="a"
          editing
          schema={{
            $defs: {
              [name]: {
                properties: {
                  name: { type: "string" },
                  body: { type: "string" },
                  ...(type === "programme" && {
                    summary: { type: "string" },
                  }),
                  ...(type === "lesson" && {
                    brief: { type: "string" },
                    learningSituation: { type: "string" },
                    summary: { type: "string" },
                    phases: descriptions,
                  }),
                  ...(type === "unit" && { rubric: descriptions }),
                },
              },
            },
          }}
          choices={[]}
          stages={[]}
          revision={2}
          close={() => {}}
        />
      </QueryClientProvider>
    </InlineEditContext.Provider>,
  );
  return { read, write };
}
// The first test loads the whole editor engine, which takes seconds on a busy CI runner.
const findEditor = () =>
  waitFor(
    () => {
      const editor = document.querySelector<HTMLElement>(".ProseMirror");
      expect(editor).toBeInTheDocument();
      return editor!;
    },
    { timeout: 15_000 },
  );
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe(
  "formatted body with links into the curriculum",
  { timeout: 20_000 },
  () => {
    it.each(["strand", "tool"])(
      "shows current titles in a %s",
      async (type) => {
        open(type);
        const editor = await findEditor();
        await waitFor(() => expect(editor).toHaveTextContent("Test kör"));
        expect(editor).toHaveTextContent("Test cél");
        expect(editor).toHaveTextContent("tool/nincs");
        // Opening a text is not a change.
        expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled();
      },
    );
    it("formats the long texts of a lesson but not its summary", async () => {
      open("lesson", body, {
        brief: "Test **vázlat**",
        summary: "Test összefoglaló",
        phases: [{ description: "Test [[tool/kor]]" }],
      });
      await findEditor();
      for (const name of ["Rövid leírás", "Tanulási helyzet", "Leírás"])
        expect(
          screen
            .getAllByRole("textbox", { name })
            .map((field) => field.tagName),
        ).not.toContain("TEXTAREA");
      expect(screen.getAllByRole("textbox", { name: "Leírás" })).toHaveLength(
        2,
      );
      expect(screen.getByText("vázlat").tagName).toBe("STRONG");
      expect(screen.getByDisplayValue("Test összefoglaló")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled();
    });
    it("formats both introduction fields of a programme", async () => {
      open("programme", "Hosszabb **leírás**", {
        summary: "Rövid **összefoglaló**",
      });
      await findEditor();
      await waitFor(() => {
        expect(screen.getByText("leírás").tagName).toBe("STRONG");
        expect(screen.getByText("összefoglaló").tagName).toBe("STRONG");
      });
      expect(screen.getByRole("button", { name: "Mentés" })).toBeDisabled();
    });
    it("formats the body of a module but keeps rubric cells plain", async () => {
      open("unit", body, { rubric: [{ description: "Test szempont" }] });
      await findEditor();
      expect(screen.getByDisplayValue("Test szempont").tagName).toBe(
        "TEXTAREA",
      );
      expect(document.querySelectorAll(".ProseMirror")).toHaveLength(1);
    });
    it("links a searched goal and saves Markdown only on Save", async () => {
      const { read, write } = open("tool", "Cél: ");
      const user = userEvent.setup();
      const editor = await findEditor();
      act(() => editor.focus());
      await user.keyboard("[[[[cél");
      const list = await screen.findByRole("listbox");
      await user.click(await within(list).findByText("Test cél"));
      expect(read).toHaveBeenCalledWith(
        "TEST-CUR/entities/?include=outcomes&q=c%C3%A9l",
        true,
      );
      expect(write).not.toHaveBeenCalled();
      await user.click(screen.getByRole("button", { name: "Mentés" }));
      await waitFor(() => expect(write).toHaveBeenCalled());
      expect(write.mock.calls[0][3]).toMatchObject({
        entity: { body: expect.stringContaining("[[strand/eq#s-1]]") },
      });
    });
    it("opens a linked element inside the editor", async () => {
      const navigate = vi.spyOn(router, "navigate").mockReturnValue();
      open("tool", "[[tool/kor]]");
      const user = userEvent.setup();
      await findEditor();
      await user.hover(await screen.findByText("Test kör"));
      await user.click(
        await screen.findByRole("button", { name: /Megnyitás/ }),
      );
      expect(navigate).toHaveBeenCalledWith(
        expect.stringContaining("/curriculum/editor/TEST-CUR/tool/kor/"),
      );
    });
  },
);
