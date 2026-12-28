import { Fragment, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus, Undo2 } from "lucide-react";
import { Button } from "./button";
import { Checkbox } from "./checkbox";
import { useLabels } from "./labels";
import { Textarea } from "./textarea";
import { Popover, PopoverClose, PopoverContent, PopoverTrigger } from "./popover";
import { cn } from "./utils";
import {
  groupRows,
  replaceRow,
  adjacent,
  findRow,
  insertRow,
  isGroup,
  moveRow,
  withoutRow,
  type ListEditorEntry,
  type ListEditorItem,
  type Place,
} from "./list-editor-order";
import { useListMoves } from "./list-editor-move";

export type { ListEditorEntry, ListEditorGroup, ListEditorItem } from "./list-editor-order";

export type ListEditorProps<T extends ListEditorItem> = {
  label: string;
  value: ListEditorEntry<T>[];
  onChange: (rows: ListEditorEntry<T>[]) => void;
  /** Return an empty row with a fresh, stable id. Group and item ids share a namespace. */
  createItem: () => T;
  /** Let the outer form protect a pending draft from premature submission. */
  onEditingChange?: (editing: boolean) => void;
  addLabel: string;
  /** Optional single-level groups. Keep group ids distinct from item ids. */
  groups?: { addLabel: string; createId: () => string };
  renderLeading?: (item: T, update: (item: T) => void) => ReactNode;
  renderMeta?: (item: T) => ReactNode;
  renderDetails?: (item: T, update: (item: T) => void) => ReactNode;
  /** The reason why this item cannot be deleted, if there is one. */
  keepReason?: (item: T) => string | undefined;
};

type Draft<T> = { row: ListEditorEntry<T>; fresh: boolean; place?: Place; full: boolean };

function ItemEditor<T extends ListEditorItem>({
  draft,
  label,
  change,
  cancel,
  commit,
  details,
  error,
  inputRef,
  helpId,
}: {
  draft: Draft<T>;
  label: string;
  change: (draft: Draft<T>) => void;
  cancel: () => void;
  commit: (next: boolean) => void;
  details: ListEditorProps<T>["renderDetails"];
  error?: string;
  inputRef: React.RefObject<HTMLTextAreaElement | null>;
  helpId: string;
}) {
  const { listEditor: l, cancel: cancelLabel } = useLabels();
  const { row, full, fresh } = draft;
  const show = details && !isGroup(row);
  return (
    <div
      className="my-1 min-w-0 rounded-sm border-l-2 border-info bg-muted p-3"
      onKeyDown={(e) => {
        // A parent dialog may have prevented its own dismissal during capture.
        // Keep Escape in the title field, but let nested pickers consume it first.
        if (
          e.key === "Escape" &&
          (!e.defaultPrevented || e.target === inputRef.current) &&
          !e.nativeEvent.isComposing
        ) {
          e.preventDefault();
          e.stopPropagation();
          cancel();
        }
      }}
    >
      {/* Long titles wrap, but a title never contains a line break. */}
      <Textarea
        rows={1}
        className="min-h-0 resize-none [field-sizing:content]"
        ref={inputRef}
        aria-label={label}
        aria-describedby={helpId}
        placeholder={label}
        value={row.title}
        aria-invalid={!!error}
        enterKeyHint="next"
        onChange={(e) => change({ ...draft, row: { ...row, title: e.target.value.replace(/\s*\n\s*/g, " ") } })}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && !e.defaultPrevented) {
            e.preventDefault();
            commit(true);
          }
        }}
      />
      {error && (
        <p className="mt-1 text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      {show && full && (
        <div className="mt-3 grid min-w-0 gap-3">
          {details(row, (updated) => change({ ...draft, row: updated }))}
        </div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
        {show && (
          <Button
            type="button"
            className="mr-auto px-2"
            variant="ghost"
            size="xs"
            aria-expanded={full}
            onClick={() => change({ ...draft, full: !full })}
          >
            <ChevronDown aria-hidden className={cn("size-4", full && "rotate-180")} />
            {full ? l.less : l.details}
          </Button>
        )}
        <Button type="button" variant="ghost" size="xs" onClick={cancel}>
          {cancelLabel}
        </Button>
        <Button type="button" size="xs" variant="secondary" onClick={() => commit(false)}>
          {fresh ? l.add : l.done}
        </Button>
      </div>
    </div>
  );
}

/** The caller owns committed data. Only the open draft and presentation are local. */
export function ListEditor<T extends ListEditorItem>({
  label,
  value,
  onChange,
  createItem,
  addLabel,
  groups,
  onEditingChange,
  renderLeading,
  renderMeta,
  renderDetails,
  keepReason,
}: ListEditorProps<T>) {
  const { listEditor: l, undo, moreActions, cancel } = useLabels();
  const [draft, setDraft] = useState<Draft<T>>();
  const [error, setError] = useState<string>();
  const [closed, setClosed] = useState(new Set<string>());
  const [selection, setSelection] = useState<Set<string>>();
  const [history, setHistory] = useState<ListEditorEntry<T>[][]>([]);
  // Discard snapshots when the parent replaces the document externally.
  const [published, setPublished] = useState(value);
  const canUndo = history.length > 0 && published === value;

  const [message, setMessage] = useState("");
  const [merging, setMerging] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const helpId = useId();
  const focus = useRef<{ id: string; caret?: number } | null>(null);
  const moves = useListMoves(value, move);
  const active = draft?.row.id;
  const selecting = selection && !draft;
  const busy = !!draft && (draft.full || !!draft.row.title.trim() || !draft.fresh || !!selection);

  useLayoutEffect(() => {
    const target = focus.current;
    if (!target) return;
    focus.current = null;
    if (input.current && active === target.id) {
      input.current.focus();
      if (target.caret != null) input.current.setSelectionRange(target.caret, target.caret);
      else input.current.select();
    } else {
      const buttons = moves.root.current?.querySelectorAll<HTMLButtonElement>("[data-grip]");
      const grip = Array.from(buttons ?? []).find((b) => b.dataset.grip === target.id);
      (grip ?? moves.root.current?.querySelector<HTMLButtonElement>("[data-add]"))?.focus();
    }
  });

  function publish(next: ListEditorEntry<T>[]) {
    if (next === value) return;
    setHistory(canUndo ? [...history.slice(-19), value] : [value]);
    setPublished(next);
    onChange(next);
    setMessage("");
  }
  function reveal(id: string) {
    setClosed((prev) => {
      const copy = new Set(prev);
      copy.delete(id);
      return copy;
    });
  }
  function open(next?: Draft<T>) {
    if (!next) setSelection(undefined);
    setDraft(next);
    setError(undefined);
    setMerging(false);
    onEditingChange?.(!!next);
    if (next) focus.current = { id: next.row.id };
    else if (draft) focus.current = { id: draft.place?.targetId ?? draft.row.id };
  }
  function add(place?: Place) {
    if (place?.side === "inside") reveal(place.targetId);
    open({ row: createItem(), fresh: true, place, full: false });
  }
  function commit(next = false, confirm = false) {
    if (!draft) return true;
    const { row, fresh, place } = draft;
    const title = row.title.trim();
    if (!title) {
      if (fresh && !draft.full && next && !selection) {
        open();
        return true;
      }
      setError(l.required);
      input.current?.focus();
      return false;
    }
    const source = selection && fresh ? groupRows(value, row.id, title, selection) : value;
    const saved = selection ? findRow(source, row.id) : { ...row, title };
    if (!saved) {
      open();
      return false;
    }
    if (isGroup(saved)) {
      const other = source.find((o) => isGroup(o) && o.id !== row.id && o.title.trim() === title);
      if (other && isGroup(other)) {
        if (!confirm) {
          setMerging(true);
          return false;
        }
        const index = source.findIndex((o) => o.id === row.id);
        const first = index < 0 || source.indexOf(other) < index ? other : saved;
        const last = first === saved ? other : saved;

        publish(
          withoutRow(source, last.id).map((o) =>
            o.id === first.id ? { ...first, items: [...first.items, ...last.items] } : o,
          ),
        );
        reveal(first.id);
        open();
        focus.current = { id: first.id };
        return true;
      }
    }
    if (selection && fresh) publish(source);
    else if (fresh) publish(insertRow(value, saved, place));
    else if (findRow(value, row.id) !== row || title !== row.title) publish(replaceRow(value, saved));
    if (next && !isGroup(saved)) add({ targetId: saved.id, side: "after" });
    else if (next && fresh && !selection && isGroup(saved)) add({ targetId: saved.id, side: "inside" });
    else open();
    return true;
  }
  function begin(action: () => void) {
    if (draft && !busy) open();
    else if (!commit()) return;
    action();
  }
  function move(id: string, place: Place) {
    const moved = findRow(value, id);
    if (!moved || selection) return;
    if (draft?.fresh && busy) return;
    if (draft?.fresh) open();
    const next = moveRow(value, id, place);
    if (next === value) return;
    const parent = next.find((o) => isGroup(o) && o.items.some((i) => i.id === id));
    if (parent) reveal(parent.id);
    const caret = document.activeElement === input.current ? input.current?.selectionStart : null;
    focus.current = { id, caret: caret ?? undefined };
    publish(next);
    setMessage(
      [l.moved, moved.title, parent?.title ?? (groups ? l.outside : "")].filter(Boolean).join(" · "),
    );
  }
  function revert() {
    const previous = history.at(-1);
    if (!previous || !canUndo) return;
    setPublished(previous);
    if (draft) open();
    onChange(previous);
    setHistory(history.slice(0, -1));
    setMessage(undo);
  }
  function toggle(id: string) {
    if (!selection || draft) return;
    const next = new Set(selection);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelection(next);
  }
  function menu(row: ListEditorEntry<T>) {
    const group = isGroup(row);
    const keep = group ? undefined : keepReason?.(row);
    if (selection) {
      if (group) return null;
      return (
        <Checkbox
          checked={selection.has(row.id)}
          disabled={!!draft}
          aria-label={row.title}
          onCheckedChange={() => toggle(row.id)}
        />
      );
    }
    const actions = [
      ...(!group && groups ? [{ name: l.selectRows, run: () => setSelection(new Set([row.id])) }] : []),
      ...[-1, 1].map((step) => {
        const place = adjacent(value, row.id, step);
        return {
          name: step < 0 ? l.up : l.down,
          icon: step < 0 ? <ArrowUp /> : <ArrowDown />,
          run: place && (() => move(row.id, place)),
        };
      }),
      group
        ? { name: l.rename, run: () => open({ row, fresh: false, full: false }) }
        : { name: l.insert, run: () => add({ targetId: row.id, side: "after" }) },
      {
        name: group && row.items.length ? l.ungroup : l.remove,
        run: !keep && (() => {
          publish(
            group
              ? value.flatMap<ListEditorEntry<T>>((o) => (o === row ? row.items : [o]))
              : withoutRow(value, row.id),
          );
          setMessage(row.title + " · " + (group && row.items.length ? l.ungroup : l.remove));
        }),
      },
    ];
    return (
      <Popover>
        <PopoverTrigger asChild disabled={busy}>
          {moves.grip(row)}
        </PopoverTrigger>
        <PopoverContent aria-label={moreActions + " · " + row.title} className="grid w-52 gap-1 p-1.5">
          {actions.map((a) => (
            <PopoverClose key={a.name} asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="justify-start"
                disabled={!a.run}
                onClick={() => {
                  if (draft) open();
                  if (a.run) a.run();
                }}
              >
                {"icon" in a && a.icon}
                {a.name}
              </Button>
            </PopoverClose>
          ))}
          {keep && <p className="px-2 pb-1 text-xs text-muted-foreground">{keep}</p>}
        </PopoverContent>
      </Popover>
    );
  }
  function editor(d: Draft<T>) {
    return (
      <div
        key={d.row.id}
        onKeyDown={(event) => {
          if (!d.fresh && event.target === input.current) moves.key(event, d.row.id);
        }}
      >
        <ItemEditor
          draft={d}
          label={isGroup(d.row) ? (groups?.addLabel ?? addLabel) : addLabel}
          change={(next) => {
            setDraft(next);
            setError(undefined);
            setMerging(false);
          }}
          inputRef={input}
          helpId={helpId}
          details={renderDetails}
          error={error}
          cancel={() => open()}
          commit={commit}
        />
        {merging && (
          <div role="alert" className="flex flex-wrap items-center gap-2 bg-muted p-3 text-sm">
            {l.duplicate}
            <Button type="button" size="xs" onClick={() => commit(false, true)}>
              {l.merge}
            </Button>
          </div>
        )}
      </div>
    );
  }
  function pending(id?: string) {
    if (!draft?.fresh) return null;
    if (draft.place?.targetId === id) return editor(draft);
  }
  function row(item: T) {
    if (draft && !draft.fresh && active === item.id) return editor(draft);
    return (
      <div
        key={item.id}
        data-entry={item.id}
        data-block={item.id}
        className={cn(
          "group/entry flex min-w-0 items-center gap-1 rounded-sm hover:bg-muted/60",
          moves.marker(item.id, moves.draggingGroup ? "block" : "row"),
        )}
      >
        {menu(item)}
        {!selection && renderLeading?.(item, (updated) => publish(replaceRow(value, updated)))}
        <button
          type="button"
          className="flex min-h-[var(--row-h)] min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 rounded-sm px-1 py-2 text-left focus-visible:ring-2 focus-visible:ring-ring"
          onKeyDown={(event) => {
            if (!selection) moves.key(event, item.id);
          }}
          onClick={() =>
            selection ? toggle(item.id) : begin(() => open({ row: item, fresh: false, full: true }))
          }
        >
          <span className="min-w-[min(14rem,100%)] flex-1 [overflow-wrap:anywhere]">{item.title}</span>
          <span className="flex max-w-full items-center gap-2 text-sm text-muted-foreground [overflow-wrap:anywhere]">
            {renderMeta?.(item)}
            <ChevronDown aria-hidden className="size-4 shrink-0" />
          </span>
        </button>
      </div>
    );
  }
  function items(list: T[], parent: string, groupTitle: string) {
    const end = list.at(-1)?.id;
    return (
      <>
        {pending(parent)}
        {list.map((item) => (
          <Fragment key={item.id}>
            {row(item)}
            {pending(item.id)}
          </Fragment>
        ))}
        {!selection &&
          (!draft?.fresh || (draft.place?.targetId !== end && draft.place?.targetId !== parent)) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="ml-8 text-muted-foreground"
              aria-label={addLabel + " · " + groupTitle}
              onClick={() =>
                begin(() =>
                  add(end ? { targetId: end, side: "after" } : { targetId: parent, side: "inside" }),
                )
              }
            >
              <Plus aria-hidden className="size-4" />
              {addLabel}
            </Button>
          )}
      </>
    );
  }
  function block(entry: ListEditorEntry<T>) {
    if (!isGroup(entry))
      return (
        <Fragment key={entry.id}>
          {row(entry)}
          {pending(entry.id)}
        </Fragment>
      );
    const collapsed = closed.has(entry.id);
    return (
      <div key={entry.id} data-block={entry.id} className={cn("my-3", moves.marker(entry.id, "block"))}>
        {draft && entry.id === active ? (
          editor(draft)
        ) : (
          <div
            className={cn("group/entry flex items-center gap-1", moves.marker(entry.id, "heading"))}
            data-heading=""
            data-entry={entry.id}
          >
            {menu(entry)}
            <button
              type="button"
              className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-sm text-left text-base font-semibold [overflow-wrap:anywhere] hover:bg-muted"
              aria-expanded={!collapsed}
              onKeyDown={(event) => {
                if (!selection) moves.key(event, entry.id);
              }}
              onClick={() =>
                begin(() =>
                  setClosed((prev) => {
                    const copy = new Set(prev);
                    if (collapsed) copy.delete(entry.id);
                    else copy.add(entry.id);
                    return copy;
                  }),
                )
              }
            >
              <ChevronRight className={cn("size-4 shrink-0", !collapsed && "rotate-90")} aria-hidden />
              <span className="min-w-0">{entry.title}</span>
              <span className="ml-auto px-1 text-sm font-normal text-muted-foreground">
                {entry.items.length}
              </span>
            </button>
            {collapsed && !selection && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={addLabel + " · " + entry.title}
                onClick={() =>
                  begin(() => {
                    reveal(entry.id);
                    const last = entry.items.at(-1);
                    add(
                      last ? { targetId: last.id, side: "after" } : { targetId: entry.id, side: "inside" },
                    );
                  })
                }
              >
                <Plus aria-hidden className="size-4" />
              </Button>
            )}
          </div>
        )}
        {!collapsed && (
          <div className="min-w-0 ml-3 border-l pl-1 sm:ml-4 sm:pl-3">
            {!entry.items.length && draft?.place?.targetId !== entry.id && (
              <span className="ml-9 text-sm text-muted-foreground">{l.empty}</span>
            )}
            {items(entry.items, entry.id, entry.title)}
          </div>
        )}
        <div data-entry={entry.id} data-end="" className={cn("h-3", moves.marker(entry.id, "end"))} />
      </div>
    );
  }
  return (
    <div
      ref={moves.root}
      role="group"
      onKeyDown={(e) => {
        if (e.key === "Escape" && selecting) {
          e.preventDefault();
          setSelection(undefined);
          return;
        }
        if (
          !draft &&
          !selection &&
          (e.ctrlKey || e.metaKey) &&
          !e.shiftKey &&
          e.key.toLowerCase() === "z" &&
          canUndo
        ) {
          e.preventDefault();
          e.stopPropagation();
          revert();
        }
      }}
      aria-label={label}
      aria-describedby={helpId}
      className="min-w-0"
    >
      {groups && selecting && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-sm bg-info-muted p-2 text-sm">
          <span className="mr-auto">
            {l.selectRows} · {selection.size}
          </span>
          <Button type="button" size="xs" variant="ghost" onClick={() => setSelection(undefined)}>
            {cancel}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="secondary"
            disabled={!selection.size}
            onClick={() =>
              open({ row: { id: groups.createId(), title: "", items: [] }, fresh: true, full: false })
            }
          >
            {l.groupRows}
          </Button>
        </div>
      )}
      {value.map(block)}
      {pending()}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {!selection && (!draft?.fresh || draft.place) && (
          <Button type="button" data-add="" variant="ghost" size="sm" onClick={() => begin(() => add())}>
            <Plus aria-hidden className="size-4" />
            {addLabel}
          </Button>
        )}
        {groups && !selection && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              begin(() =>
                open({ row: { id: groups.createId(), title: "", items: [] }, fresh: true, full: false }),
              )
            }
          >
            <Plus aria-hidden className="size-4" />
            {groups.addLabel}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="xs"
          disabled={!canUndo || busy || !!selection}
          onClick={revert}
          className="ml-auto"
        >
          <Undo2 aria-hidden className="size-4" />
          {undo}
        </Button>
      </div>
      <div className="sr-only" role="status">
        {message}
      </div>
      <p id={helpId} className="mt-2 text-xs text-muted-foreground">
        {l.help}
      </p>
    </div>
  );
}
