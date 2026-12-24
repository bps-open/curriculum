import { MarkdownEditor, type MarkdownEditorProps } from "@bps/ui/react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BookOpen,
  Columns3,
  GraduationCap,
  Lightbulb,
  Link2,
  Map as MapIcon,
  Presentation,
  Target,
  Wrench,
} from "lucide-react";
import { useCallback, useMemo } from "react";
import { read } from "./api";
import { contentHref, kinds } from "./model";
import { linkTargets } from "./outcome-context";
import { base, navigate } from "./router";
import type { Document } from "./workflow-model";

type SearchResult = {
  reference: string;
  type: string;
  name: string;
  snippet: string;
};
const icons = {
  strand: Columns3,
  programme: MapIcon,
  unit: BookOpen,
  lesson: Presentation,
  activity: Activity,
  concept: Lightbulb,
  tool: Wrench,
  thread: Link2,
};
const entityTypes: MarkdownEditorProps["entityTypes"] = {
  ...Object.fromEntries(
    Object.entries(icons).map(([type, icon]) => [
      type,
      { label: kinds[type], icon },
    ]),
  ),
  outcome: { label: "Cél", icon: Target },
  curriculum: { label: "Kurikulum", icon: GraduationCap },
};

/** The shared Markdown editor with links into the open curriculum. */
export function CurriculumMarkdownEditor({
  code,
  ...props
}: { code: string } & Pick<
  MarkdownEditorProps,
  "label" | "value" | "onChange" | "disabled"
>) {
  // The same query as in App.tsx, so this reads the already loaded document.
  const { data: doc } = useQuery({
    queryKey: ["curriculum", code, "workflow-document", true],
    queryFn: () => read<Document>(code + "/export/json/", true),
  });
  const targets = useMemo(() => doc && linkTargets(doc), [doc]);
  const resolveEntity = useCallback(
    (ref: string) => targets && (targets.get(ref) ?? null),
    [targets],
  );
  const searchEntities = useCallback(
    async (query: string) => {
      const q = query.trim();
      const { results } = await read<{ results: SearchResult[] }>(
        `${code}/entities/?include=outcomes` +
          (q && "&q=" + encodeURIComponent(q)),
        true,
      );
      return results.map((r) => ({
        ref: r.reference,
        type: r.type,
        title: r.name,
        subtitle: r.type === "outcome" ? r.snippet : undefined,
      }));
    },
    [code],
  );
  const onOpen = useCallback(
    (ref: string) =>
      navigate(contentHref(base(code, true), ref, window.location.search)),
    [code],
  );
  return (
    <MarkdownEditor
      {...props}
      searchEntities={searchEntities}
      resolveEntity={resolveEntity}
      onOpen={onOpen}
      entityTypes={entityTypes}
    />
  );
}
