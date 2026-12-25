import { useLabels } from "./labels";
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
  const labels = useLabels();
  return (
    <Suspense
      fallback={<p role="status">{props.label}: {labels.editorLoading}</p>}
    >
      <Content {...props} />
    </Suspense>
  );
}
