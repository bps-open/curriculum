import { useLabels } from "./labels";
import { lazy, Suspense } from "react";
import type { LucideIcon } from "lucide-react";

export type LinkedEntity = {
  type: string;
  title: string;
  subtitle?: string;
  summary?: string;
};
export type EntitySuggestion = LinkedEntity & { ref: string };

export type MarkdownEditorProps = {
  label: string;
  /** CommonMark text; entity links are written as `[[type/id]]`. */
  value: string;
  onChange?: (markdown: string) => void;
  disabled?: boolean;
  className?: string;
  /** Opens with `[[` or `@`; without it entity links stay readable but cannot be searched. */
  searchEntities?: (query: string) => Promise<EntitySuggestion[]>;
  /** The target's current data; `null` is a broken link, `undefined` is not known yet. */
  resolveEntity?: (ref: string) => LinkedEntity | null | undefined;
  onOpen?: (ref: string) => void;
  entityTypes?: Record<string, { label: string; icon: LucideIcon }>;
};

// Load the editor engine only when a form actually needs formatted text.
const Content = lazy(() => import("./markdown-editor-content"));

export function MarkdownEditor(props: MarkdownEditorProps) {
  const labels = useLabels();
  return (
    <Suspense
      fallback={<p role="status">{props.label}: {labels.editorLoading}</p>}
    >
      <Content {...props} />
    </Suspense>
  );
}
