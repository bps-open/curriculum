import { Button, Field, Input, RichTextEditor, Textarea } from "@bps/ui/react";
import { useContext, useState, type ReactNode } from "react";
import { marked } from "marked";
import { csrf } from "./api";
import { FormattedTextContext } from "./SchemaForm";
import {
  cleanHtml,
  isHtml,
  Questions,
  ResourceLinks,
  ToolHtml,
} from "./ToolContent";

function Description({
  value,
  disabled,
  change,
  legacy,
}: {
  value: string;
  disabled: boolean;
  change: (v: string) => void;
  legacy: ReactNode;
}) {
  const [mode, setMode] = useState<
    "source" | "visual" | "preview" | "markdown"
  >(!value || isHtml(value) ? "preview" : "markdown");
  if (mode === "markdown")
    return (
      <>
        {legacy}
        <Button
          type="button"
          disabled={disabled}
          onClick={() => {
            change(cleanHtml(marked.parse(value, { async: false })));
            setMode("preview");
          }}
        >
          Átalakítás HTML-re
        </Button>
      </>
    );
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {(["visual", "source", "preview"] as const).map((m) => (
          <Button
            key={m}
            type="button"
            variant={mode === m ? "default" : "outline"}
            aria-pressed={mode === m}
            onClick={() => setMode(m)}
          >
            {
              {
                visual: value ? "Szerkesztés" : "Leírás hozzáadása",
                source: "HTML-forrás",
                preview: "Előnézet",
              }[m]
            }
          </Button>
        ))}
      </div>
      {mode === "source" ? (
        <Field>
          HTML-forrás
          <Textarea
            rows={14}
            value={value}
            disabled={disabled}
            onChange={(e) => change(e.target.value)}
          />
        </Field>
      ) : mode === "preview" ? (
        <ToolHtml value={value} />
      ) : (
        <>
          <RichTextEditor
            label="Az eszköz leírása"
            value={cleanHtml(value)}
            disabled={disabled}
            onChange={change}
          />
          <small>
            Összetett HTML, például táblázat szerkesztéséhez használd a
            HTML-forrást. A vizuális szerkesztő egyszerűsítheti a formázást.
          </small>
        </>
      )}
    </div>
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
  const [edit, setEdit] = useState(false);
  return (
    <div className="grid gap-6">
      <section>
        {field("name")}
        {field("summary")}
      </section>
      <section className="grid gap-3">
        <h2>Leírás</h2>
        <Description
          value={draft.body ?? ""}
          legacy={field("body")}
          disabled={disabled}
          change={(v) => change("body", v)}
        />
      </section>
      <section className="grid gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2>Kérdések</h2>
          <Button
            type="button"
            variant="outline"
            onClick={() => setEdit(!edit)}
          >
            {edit
              ? "Lista megtekintése"
              : draft.questionGroups?.length
                ? "Kérdések szerkesztése"
                : "Kérdéscsoport hozzáadása"}
          </Button>
        </div>
        {edit ? (
          field("questionGroups")
        ) : (
          <Questions groups={draft.questionGroups ?? []} />
        )}
      </section>
      <section className="grid gap-3">
        <h2>Használat</h2>
        {field("usageContexts")}
        {field("tips")}
      </section>
      <section className="grid gap-3">
        <h2>Csatolmányok és segédanyagok</h2>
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
