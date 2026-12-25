import { useState } from "react";
import { useLabels, RichTextEditor } from "../../src";

export default function RichTextEditorExample() {
  const en = useLabels().language === "en";
  const [html, setHtml] = useState(
    en
      ? "<p>Example <strong>formatted</strong> text.</p>"
      : "<p>Test <strong>formázott</strong> szöveg.</p>",
  );
  return <RichTextEditor label={en ? "Description" : "Leírás"} value={html} onChange={setHtml} />;
}
