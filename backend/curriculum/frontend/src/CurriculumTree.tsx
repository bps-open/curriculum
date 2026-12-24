import {
  Button,
  NavigationItem,
  NavigationTree,
  type TreeNode,
} from "@bps/ui/react";
import { Plus } from "lucide-react";
import { contentHref, strandLevelNames, type StrandLevel } from "./model";
import { ownedOutcomes } from "./outcome-context";
import { base } from "./router";
import type { Document, Entity } from "./workflow-model";

type Row = { strand: Entity; ancestors: string[] };

/** Strands in teaching order under their parent; `loose` ones have no place yet. */
export function curriculumTree(doc: Document) {
  const strands = new Map(
    doc.entities.filter((e) => e.type === "strand").map((e) => [e.id, e]),
  );
  const rows: Row[] = [];
  const add = (id: string, ancestors: string[]) => {
    const strand = strands.get(id);
    if (!strand) return;
    strands.delete(id);
    rows.push({ strand, ancestors });
    for (const child of strand.subStrands ?? []) add(child, [...ancestors, id]);
  };
  for (const id of doc.curriculum.strands ?? []) add(id, []);
  return { rows, loose: [...strands.values()] };
}

// On a phone the sidebar sits above the content; don't scroll the page to the tree.
const stacked = () => !!window.matchMedia?.("(max-width: 760px)").matches;
// The tree sits under the section and page levels of the editor menu.
const inset = 38;
const textStart = inset + 28;

/** Sidebar navigation of the curriculum plan; the chosen level opens beside it. */
export function CurriculumTree({
  code,
  doc,
  slug,
  create,
  onPick,
}: {
  code: string;
  doc: Document;
  slug: string;
  create: (topic: boolean) => void;
  onPick: () => void;
}) {
  const { rows, loose } = curriculumTree(doc);
  const strands = new Map(rows.map(({ strand }) => [strand.id, strand]));
  const node = (strand: Entity, seen = new Set<string>()): TreeNode => {
    const goals = ownedOutcomes(strand).length;
    seen.add(strand.id);
    return {
      id: strand.id,
      label: strand.name ?? "",
      href: contentHref(base(code, true), "strand/" + strand.id, "?view=plan"),
      count:
        goals > 0 ? (
          <>
            {goals}
            <span className="sr-only"> cél</span>
          </>
        ) : undefined,
      children: ((strand.subStrands ?? []) as string[])
        .filter((id) => strands.has(id) && !seen.has(id))
        .map((id) => node(strands.get(id)!, seen)),
    };
  };
  const top = rows.filter((row) => !row.ancestors.length);
  const tree = (nodes: TreeNode[]) => (
    <NavigationTree
      nodes={nodes}
      current={slug}
      onSelect={onPick}
      inset={inset}
      scrollToCurrent={!stacked()}
    />
  );
  return (
    <nav aria-label="Tantervi fa" className="curriculum-tree">
      <ul>
        <li>
          <NavigationItem asChild>
            <a
              className="font-semibold"
              style={{ paddingInlineStart: textStart }}
              onClick={onPick}
              href={base(code, true) + "?view=metadata"}
            >
              {doc.curriculum.name}
              <span className="text-xs font-normal">Tantárgy</span>
            </a>
          </NavigationItem>
        </li>
      </ul>
      {tree(top.map(({ strand }) => node(strand)))}
      <div
        className="flex flex-wrap gap-2 py-2"
        style={{ paddingInlineStart: textStart - 8 }}
      >
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => create(false)}
        >
          <Plus size={16} aria-hidden /> Új elem
        </Button>
        {rows.some((row) => row.ancestors.length === 1) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => create(true)}
          >
            <Plus size={16} aria-hidden /> Új téma
          </Button>
        )}
      </div>
      {loose.length > 0 && (
        <>
          <h3
            className="mt-4 text-sm font-semibold"
            style={{ paddingInlineStart: textStart - 8 }}
          >
            Besorolásra vár ({loose.length})
          </h3>
          <p
            className="text-xs text-muted-foreground"
            style={{ paddingInlineStart: textStart - 8 }}
          >
            Még nincs szülőjük a fában.
          </p>
          {tree(loose.map((strand) => ({ ...node(strand), children: [] })))}
        </>
      )}
    </nav>
  );
}

export const strandLevel = (entity: Entity, inferred?: StrandLevel) =>
  strandLevelNames[(inferred ?? entity["x-bps-strandLevel"]) as StrandLevel];
