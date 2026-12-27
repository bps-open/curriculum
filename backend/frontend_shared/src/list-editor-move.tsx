import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { GripVertical } from "lucide-react";
import { useLabels } from "./labels";
import { cn } from "./utils";
import {
  adjacent,
  isGroup,
  type ListEditorEntry,
  type ListEditorItem,
  type Place,
} from "./list-editor-order";

type Drag = { id: string; group: boolean; place?: Place };

// Use the same midpoint rule as DataGrid. A group handle targets whole blocks.
// For items, the heading's lower half inserts inside, its upper half before.
function hit(root: HTMLElement, { clientX, clientY }: PointerEvent, whole: boolean): Place | undefined {
  const node = document.elementFromPoint(clientX, clientY);
  const target = node?.closest<HTMLElement>(whole ? "[data-block]" : "[data-entry]");
  if (!target || !root.contains(target)) return;
  const box = target.getBoundingClientRect();
  const below = clientY > box.top + box.height / 2;
  const targetId = whole ? target.dataset.block! : target.dataset.entry!;
  if (target.hasAttribute("data-end")) return { targetId, side: "after" };
  return { targetId, side: below ? (target.hasAttribute("data-heading") ? "inside" : "after") : "before" };
}

export function useListMoves<T extends ListEditorItem>(
  rows: ListEditorEntry<T>[],
  move: (id: string, place: Place) => void,
) {
  const root = useRef<HTMLDivElement>(null);
  const dropped = useRef(false);
  const [drag, setDrag] = useState<Drag>();
  const labels = useLabels().listEditor;

  function key(event: KeyboardEvent, id: string) {
    if (event.nativeEvent.isComposing) return;
    if (!event.altKey || !(event.metaKey || event.ctrlKey) || !["ArrowUp", "ArrowDown"].includes(event.key))
      return;
    event.preventDefault();
    const place = adjacent(rows, id, event.key === "ArrowUp" ? -1 : 1);
    if (place) move(id, place);
  }

  function grip(row: ListEditorEntry<T>) {
    const whole = isGroup(row);
    return (
      <button
        type="button"
        aria-label={labels.move + " · " + row.title}
        data-grip={row.id}
        aria-keyshortcuts="Meta+Alt+ArrowUp Meta+Alt+ArrowDown Control+Alt+ArrowUp Control+Alt+ArrowDown"
        className="flex size-11 shrink-0 touch-none cursor-grab items-center justify-center rounded-sm text-muted-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:size-8 md:opacity-50 md:group-hover/entry:opacity-100 md:focus-visible:opacity-100"
        onKeyDown={(event) => key(event, row.id)}
        onPointerDown={(event) => {
          if (event.button !== 0 || !event.isPrimary) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          dropped.current = false;
          setDrag({ id: row.id, group: whole });
        }}
        onPointerMove={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId) || !root.current) return;
          const place = hit(root.current, event, whole);
          setDrag({ id: row.id, group: whole, place: place?.targetId === row.id ? undefined : place });
        }}
        onPointerUp={(event) => {
          if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
          const place = root.current && hit(root.current, event, whole);
          setDrag(undefined);
          if (place && place.targetId !== row.id) {
            dropped.current = true;
            move(row.id, place);
          }
        }}
        onClick={(event) => {
          if (dropped.current && event.detail) {
            event.preventDefault();
            dropped.current = false;
          }
        }}
        onLostPointerCapture={() => setDrag(undefined)}
      >
        <GripVertical aria-hidden className="size-4" />
      </button>
    );
  }

  function marker(id: string, part: "row" | "block" | "heading" | "end" = "row") {
    const block = part === "block";
    const end = part === "end";
    const target = drag?.place?.targetId === id && drag.group === block ? drag.place.side : undefined;
    return cn(
      drag?.id === id && !end && drag.group === block && "opacity-40",
      target === "before" && !end && "shadow-[inset_0_2px_0_var(--info)]",
      target === "inside" && !end && "bg-info-muted shadow-[inset_0_-2px_0_var(--info)]",
      target === "after" && part !== "heading" && "shadow-[inset_0_-2px_0_var(--info)]",
    );
  }
  return { root, grip, key, marker, draggingGroup: drag?.group };
}
