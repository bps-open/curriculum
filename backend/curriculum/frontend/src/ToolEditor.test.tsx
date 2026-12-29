import { toolDocument } from "./ToolContent";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useState } from "react";
import schema from "../../formats/schema/bps-curriculum.schema.json";
import { EntityFields } from "./EntityFields";
import { FormattedTextContext } from "./SchemaForm";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function Example({ body = "" }: { body?: string }) {
  const [draft, setDraft] = useState<any>(
    toolDocument({
      name: "Önreflexió",
      type: "tool",
      id: "questions",
      summary: "Összefoglaló",
      body,
      questionGroups: [
        {
          title: "Mit tudunk?",
          prompt: "Gondold végig!",
          questions: [
            "Mit látnak rajtunk a gyerekek?",
            { text: "Mit érzel?", rulerSkill: "label" },
          ],
        },
      ],
    }),
  );
  return (
    <FormattedTextContext.Provider value={{ code: "TEST", fields: [] }}>
      <EntityFields
        draft={draft}
        original={draft}
        defs={schema.$defs}
        properties={schema.$defs.Tool.properties}
        choices={[]}
        stages={[]}
        blocked={false}
        setDraft={setDraft}
      />
    </FormattedTextContext.Provider>
  );
}
it("shows both question formats before opening any details and keeps them editable", () => {
  render(<Example />);
  expect(screen.getByText("Mit látnak rajtunk a gyerekek?")).toBeVisible();
  expect(screen.getByText("Mit érzel? (label)")).toBeVisible();
  expect(screen.getByText("Gondold végig!")).toBeVisible();
  expect(screen.queryByText("Kérdések szerkesztése")).toBeNull();
  expect(screen.queryByText("Kérdéscsoportok")).toBeNull();
});
it("flattens all legacy sections once without altering attachments or source data", () => {
  const old = {
    type: "tool",
    body: "## Első",
    usageContexts: ["Kör", { context: "Óra", purpose: "Ráhangolás" }],
    tips: ["<b>idézet</b>"],
    resources: [{ title: "lap" }],
  };
  const next = toolDocument(old);
  expect(next.body).toContain("<h2>Első</h2>");
  expect(next.body).toContain("<li>Óra – Ráhangolás</li>");
  expect(next.body).toContain("&lt;b&gt;");
  expect(next.resources).toEqual(old.resources);
  expect(next).not.toHaveProperty("usageContexts");
  expect(next).not.toHaveProperty("tips");
  expect(toolDocument(next)).toEqual(next);
  expect(old.body).toBe("## Első");
});
it("renders safe HTML and supports source editing", () => {
  render(<Example body="<h2>Bevezető</h2><script>alert(1)</script>" />);
  expect(screen.getByText("Bevezető")).toBeVisible();
  expect(document.querySelector(".prose script")).toBeNull();
  fireEvent.click(screen.getByText("Szerkesztés"));
  fireEvent.click(screen.getByRole("button", { name: "HTML-forrás" }));
  fireEvent.change(screen.getByRole("textbox", { name: "HTML-forrás" }), {
    target: { value: "<p><strong>Új szöveg</strong></p>" },
  });
  fireEvent.click(screen.getByText("Előnézet"));
  expect(screen.getByText("Új szöveg").tagName).toBe("STRONG");
});
it("renders legacy Markdown in the same body", () => {
  render(<Example body="## Fejezet" />);

  expect(screen.getByRole("heading", { name: "Fejezet" })).toBeVisible();
});
it("adds a private attachment to the draft with a local download link", async () => {
  const path = "/curriculum/attachments/TEST/" + "a".repeat(64) + "/";
  const fetch = vi.fn().mockResolvedValue({
    ok: true,
    json: async () => ({ url: "https://admin.budapestschool.org" + path }),
  });
  vi.stubGlobal("fetch", fetch);
  render(<Example body="<p>Leírás</p>" />);
  fireEvent.change(screen.getByLabelText(/Fájl csatolása/), {
    target: { files: [new File(["template"], "sablon.pdf")] },
  });
  expect(
    await screen.findByRole("link", { name: "sablon.pdf" }),
  ).toHaveAttribute("href", path);
  expect(screen.getByText(/· Belső/)).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    "/curriculum/attachments/TEST/",
    expect.objectContaining({ method: "POST", body: expect.any(FormData) }),
  );
});
it("opens the visual HTML editor for a new description", async () => {
  render(<Example />);
  fireEvent.click(screen.getByText("Szerkesztés"));
  const editor = await screen.findByRole("textbox", {
    name: "Tartalom",
  });
  expect(editor).toHaveAttribute("contenteditable", "true");
});
it("keeps table markup when editing an imported handbook", () => {
  render(<Example body="<table><tr><td>Óra</td></tr></table>" />);
  expect(screen.getByRole("cell", { name: "Óra" })).toBeVisible();
  fireEvent.click(screen.getByText("Szerkesztés"));
  expect(
    (
      screen.getByRole("textbox", {
        name: "HTML-forrás",
      }) as HTMLTextAreaElement
    ).value,
  ).toContain("<td>Óra</td>");
  expect(screen.queryByText("Vizuális nézet")).toBeNull();
});
