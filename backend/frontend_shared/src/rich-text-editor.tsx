import { lazy, Suspense } from "react";

export type RichTextEditorProps = {
  label: string;
  value: string;
  onChange?: (html: string) => void;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
};

// Load the editor engine only when a form actually needs formatted text.
const Content = lazy(() => import("./rich-text-editor-content"));

export function RichTextEditor(props: RichTextEditorProps) {
  return (
    <Suspense
      fallback={<p role="status">{props.label}: szerkesztő betöltése…</p>}
    >
      <Content {...props} />
    </Suspense>
  );
}
