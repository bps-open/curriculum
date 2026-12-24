import { useState } from "react";
import { RichTextEditor } from "../../src";

export default function RichTextEditorExample() {
  const [html, setHtml] = useState("<p>Test <strong>formázott</strong> szöveg.</p>");
  return <RichTextEditor label="Leírás" value={html} onChange={setHtml} />;
}
