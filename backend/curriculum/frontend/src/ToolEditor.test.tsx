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
  const [draft, setDraft] = useState<any>({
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
  });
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
  expect(screen.getByText("Mit érzel?")).toBeVisible();
  expect(screen.getByText("Gondold végig!")).toBeVisible();
  fireEvent.click(screen.getByText("Kérdések szerkesztése"));
  expect(
    screen.getByRole("button", { name: "Kérdéscsoportok: eltávolítás 1" }),
  ).toBeVisible();
});
it("renders safe HTML and supports source editing", () => {
  render(<Example body="<h2>Bevezető</h2><script>alert(1)</script>" />);
  expect(screen.getByText("Bevezető")).toBeVisible();
  expect(document.querySelector(".prose script")).toBeNull();
  fireEvent.click(screen.getByText("HTML-forrás"));
  fireEvent.change(screen.getByRole("textbox", { name: "HTML-forrás" }), {
    target: { value: "<p><strong>Új szöveg</strong></p>" },
  });
  fireEvent.click(screen.getByText("Előnézet"));
  expect(screen.getByText("Új szöveg").tagName).toBe("STRONG");
});
it("converts Markdown only on request", () => {
  render(<Example body="## Fejezet" />);
  fireEvent.click(screen.getByText("Átalakítás HTML-re"));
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
  fireEvent.click(screen.getByText("Leírás hozzáadása"));
  const editor = await screen.findByRole("textbox", {
    name: "Az eszköz leírása",
  });
  expect(editor).toHaveAttribute("contenteditable", "true");
});
