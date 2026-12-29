import { Button, Field, Input, RichTextEditor, Textarea } from "@bps/ui/react";
import { useContext, useState, type ReactNode } from "react";
import { base } from "./router";
import { csrf } from "./api";
import { FormattedTextContext } from "./SchemaForm";
import {
  cleanHtml,
  asHtml,
  isHtml,
  ResourceLinks,
  ToolHtml,
} from "./ToolContent";

function Body({
  value,
  disabled,
  change,
}: {
  value: string;
  disabled: boolean;
  change: (v: string) => void;
}) {
  const { code } = useContext(FormattedTextContext);
  const [mode, setMode] = useState<"visual" | "preview" | "source">("preview");
  const html = value;
  // Tiptap drops unsupported blocks on the first keystroke.
  const sourceOnly = /<(table|figure|details|pre|hr|h[1456]|sub|sup)\b/i.test(
    html,
  );
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2>Tartalom</h2>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() =>
              setMode(
                mode === "preview"
                  ? sourceOnly
                    ? "source"
                    : "visual"
                  : "preview",
              )
            }
          >
            {mode === "preview" ? "Szerkesztés" : "Előnézet"}
          </Button>
          {mode !== "preview" && !sourceOnly && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setMode(mode === "source" ? "visual" : "source")}
            >
              {mode === "source" ? "Vizuális nézet" : "HTML-forrás"}
            </Button>
          )}
        </div>
      </div>
      {mode === "source" ? (
        <Field>
          HTML-forrás
          <Textarea
            rows={16}
            disabled={disabled}
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        </Field>
      ) : mode === "visual" ? (
        <RichTextEditor
          label="Tartalom"
          value={cleanHtml(html)}
          disabled={disabled}
          onChange={change}
        />
      ) : (
        <ToolHtml value={html} href={base(code, true)} />
      )}
    </section>
  );
}

function Upload({
  disabled,
  onUploading,
  append,
}: {
  disabled: boolean;
  onUploading?: (busy: boolean) => void;
  append: (resource: object) => void;
}) {
  const { code } = useContext(FormattedTextContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function upload(file: File) {
    setError("");
    if (file.size > 10 * 1024 * 1024) {
      setError("Legfeljebb 10 MB-os fájlt válassz.");
      return;
    }
    setBusy(true);
    onUploading?.(true);
    try {
      const data = new FormData();
      data.append("file", file);
      const response = await fetch(
        "/curriculum/attachments/" + encodeURIComponent(code) + "/",
        {
          method: "POST",
          body: data,
          headers: { "X-CSRFToken": decodeURIComponent(csrf()) },
        },
      );
      const result = await response.json();
      if (!response.ok || !result.url) {
        setError(result.error || "Sikertelen feltöltés.");
        return;
      }
      append({
        title: file.name,
        kind: "attachment",
        url: result.url,
        visibility: "internal",
      });
    } catch {
      setError("A feltöltés nem sikerült. Próbáld újra.");
    } finally {
      setBusy(false);
      onUploading?.(false);
    }
  }
  return (
    <div className="grid gap-1">
      <Field>
        Fájl csatolása (PDF, PNG, JPEG · max. 10 MB)
        <Input
          type="file"
          disabled={disabled || busy}
          accept="application/pdf,image/png,image/jpeg"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) void upload(file);
          }}
        />
      </Field>
      <small>
        Az új fájl belső. A csatolmányok szerkesztésénél teheted nyilvánossá.
        Feltöltés után mentsd az adatlapot.
      </small>
      {busy && <p role="status">Feltöltés…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}

export function ToolEditor({
  draft,
  disabled,
  field,
  change,
  onUploading,
  append,
}: {
  draft: any;
  disabled: boolean;
  field: (key: string) => ReactNode;
  change: (key: string, v: string) => void;
  onUploading?: (busy: boolean) => void;
  append: (resource: object) => void;
}) {
  const [legacy, setLegacy] = useState(
    Boolean(draft.body && !isHtml(draft.body)),
  );
  return (
    <div className="grid gap-6">
      <section>
        {field("name")}
        {field("summary")}
      </section>
      {legacy && draft.body && !isHtml(draft.body) ? (
        <section>
          {field("body")}
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => {
              change("body", asHtml(draft.body));
              setLegacy(false);
            }}
          >
            Átalakítás HTML-re
          </Button>
        </section>
      ) : (
        <Body
          value={draft.body ?? ""}
          disabled={disabled}
          change={(v) => change("body", v)}
        />
      )}
      <section className="grid gap-3">
        <h2>Csatolmányok</h2>
        <ResourceLinks resources={draft.resources ?? []} />
        <Upload disabled={disabled} append={append} onUploading={onUploading} />
        <details>
          <summary>Csatolmányok szerkesztése és link hozzáadása</summary>
          {field("resources")}
        </details>
      </section>
    </div>
  );
}
