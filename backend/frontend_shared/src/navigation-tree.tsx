import { ChevronDown, ChevronRight, FileText, Folder } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { Button } from "./button";
import { NavigationItem } from "./navigation";

export type TreeNode = {
  id: string;
  label: string;
  href: string;
  /** Small number at the end of the row, e.g. how many goals it has. */
  count?: ReactNode;
  children?: TreeNode[];
};

const step = 28; // icon slot + gap: a child's icon starts under its parent's text

/**
 * Sidebar tree in the style of Craft: every row has an icon in a fixed slot
 * (folder or page), the arrow takes its place on hover or focus, and a thin
 * line runs down each open level. The ancestors of `current` always open.
 */
export function NavigationTree({
  nodes,
  current,
  onSelect,
  inset = 8,
  scrollToCurrent = true,
  emptyLabel = "Névtelen elem",
}: {
  nodes: TreeNode[];
  current?: string;
  /** Called on a row click; a router may preventDefault and navigate itself. */
  onSelect?: (node: TreeNode, event: MouseEvent<HTMLAnchorElement>) => void;
  /** Where the top level's icon starts, in px. */
  inset?: number;
  scrollToCurrent?: boolean;
  /** Shown for a node without a label, so its link is never empty. */
  emptyLabel?: string;
}) {
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const rows: { node: TreeNode; ancestors: string[] }[] = [];
  const walk = (list: TreeNode[], ancestors: string[]) => {
    for (const node of list) {
      rows.push({ node, ancestors });
      if (node.children?.length) walk(node.children, [...ancestors, node.id]);
    }
  };
  walk(nodes, []);
  const path =
    rows.find((row) => row.node.id === current)?.ancestors.join("/") ?? "";
  const currentRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const opened = path.split("/");
    setCollapsed((old) =>
      opened.some((id) => old.has(id))
        ? new Set([...old].filter((id) => !opened.includes(id)))
        : old,
    );
  }, [path]);
  useEffect(() => {
    if (scrollToCurrent)
      currentRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [current, scrollToCurrent]);
  const at = (depth: number) => inset + depth * step;

  return (
    <ul>
      {rows
        .filter(({ ancestors }) => !ancestors.some((id) => collapsed.has(id)))
        .map(({ node, ancestors }) => {
          const depth = ancestors.length;
          const branch = !!node.children?.length;
          const expanded = !collapsed.has(node.id);
          const active = node.id === current;
          const Icon = branch ? Folder : FileText;
          return (
            <li key={node.id} className="group/row relative">
              {ancestors.map((id, level) => (
                <span
                  key={id}
                  aria-hidden
                  className="absolute inset-y-0 w-px bg-muted-foreground/30"
                  style={{ insetInlineStart: at(level) + 9 }}
                />
              ))}
              {branch && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  className="absolute top-[7px] z-1 size-5 min-h-0 p-0 opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100"
                  style={{ insetInlineStart: at(depth) }}
                  aria-label={`${expanded ? "Becsukás" : "Kinyitás"}: ${node.label}`}
                  aria-expanded={expanded}
                  onClick={() =>
                    setCollapsed((old) => {
                      const next = new Set(old);
                      if (expanded) next.add(node.id);
                      else next.delete(node.id);
                      return next;
                    })
                  }
                >
                  {expanded ? (
                    <ChevronDown size={14} aria-hidden />
                  ) : (
                    <ChevronRight size={14} aria-hidden />
                  )}
                </Button>
              )}
              <NavigationItem asChild active={active}>
                <a
                  ref={active ? currentRef : undefined}
                  href={node.href}
                  onClick={(event) => onSelect?.(node, event)}
                  className="justify-start text-start text-[13px] md:min-h-[34px] md:py-1.5"
                  style={{ paddingInlineStart: at(depth) }}
                >
                  <Icon
                    size={16}
                    aria-hidden
                    className={
                      "w-5 shrink-0 text-muted-foreground" +
                      (branch
                        ? " group-hover/row:invisible group-has-[>button:focus-visible]/row:invisible"
                        : "")
                    }
                  />
                  <span className="min-w-0 flex-1">
                    {node.label || emptyLabel}
                  </span>
                  {node.count != null && (
                    <span className="text-xs tabular-nums">{node.count}</span>
                  )}
                </a>
              </NavigationItem>
            </li>
          );
        })}
    </ul>
  );
}
