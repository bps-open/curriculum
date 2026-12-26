import { useLabels } from "./labels";
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type ChainedCommands,
  type Editor,
} from "@tiptap/react";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import {
  Globe,
  Heading2,
  Heading3,
  Link2,
  List,
  ListOrdered,
  Pilcrow,
  TextQuote,
  type LucideIcon,
} from "lucide-react";
import { createMarkdownCodec, type MarkdownSource } from "./markdown-codec";
import { EntityContext, EntityLinkWithChip } from "./markdown-entity-link";
import {
  markdownExtensions,
  MarkdownKeys,
  triggerKey,
  type Trigger,
} from "./markdown-extensions";
import type { EntitySuggestion, MarkdownEditorProps } from "./markdown-editor";
import { Popover, PopoverAnchor, PopoverContent } from "./popover";
import { richTextClass, RichTextToolbar } from "./rich-text-toolbar";
import { cn } from "./utils";

type MenuItem = {
  key: string;
  label: string;
  detail?: string;
  icon: LucideIcon;
  run: (editor: Editor, trigger: Trigger) => void;
};

const isMac =
  typeof navigator !== "undefined" &&
  /Mac|iP(hone|ad)/.test(navigator.platform);
const keys = (text: string) =>
  isMac
    ? text
    : text.replace("⌘", "Ctrl+").replace("⌥", "Alt+").replace("⇧", "Shift+");

const replaceTrigger = (editor: Editor, { from, to }: Trigger) =>
  editor.chain().focus().deleteRange({ from, to });
const block = (
  label: string,
  icon: LucideIcon,
  shortcut: string,
  apply: (chain: ChainedCommands) => ChainedCommands,
): MenuItem => ({
  key: label,
  label,
  icon,
  detail: keys(shortcut),
  run: (editor, trigger) => apply(replaceTrigger(editor, trigger)).run(),
});
const blockOptions = (labels: ReturnType<typeof useLabels>) => [
  block(labels.paragraph, Pilcrow, "⌘⌥0", (chain) => chain.setParagraph()),
  block(labels.heading, Heading2, "⌘⌥2", (chain) => chain.setHeading({ level: 2 })),
  block(labels.subheading, Heading3, "⌘⌥3", (chain) => chain.setHeading({ level: 3 })),
  block(labels.bulletList, List, "⌘⇧8", (chain) => chain.toggleBulletList()),
  block(labels.numberList, ListOrdered, "⌘⇧7", (chain) =>
    chain.toggleOrderedList(),
  ),
  block(labels.quote, TextQuote, "⌘⇧B", (chain) => chain.toggleBlockquote()),
];

const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Search results of the open `[[` / `@` menu, debounced; a late answer is ignored. */
function useEntitySearch(
  query: string | null,
  search: MarkdownEditorProps["searchEntities"],
) {
  const [answer, setAnswer] = useState<{
    query: string;
    results: EntitySuggestion[];
    failed?: boolean;
  }>();
  const latest = useRef(search);
  useEffect(() => {
    latest.current = search;
  });
  useEffect(() => {
    if (query === null) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const results = (await latest.current?.(query)) ?? [];
        if (current) setAnswer({ query, results });
      } catch {
        if (current) setAnswer({ query, results: [], failed: true });
      }
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query]);
  return { ...answer, pending: answer?.query !== query };
}

/** Controlled Markdown editor. Loading text never reports a change; only user edits do. */
export default function MarkdownEditorContent({
  label,
  value,
  onChange,
  disabled = false,
  className,
  searchEntities,
  resolveEntity,
  onOpen,
  entityTypes,
}: MarkdownEditorProps) {
  const labels = useLabels();
  const id = useId();
  const [linkOpen, setLinkOpen] = useState(false);
  const [active, setActive] = useState({ menu: "", index: 0 });
  const source = useRef<MarkdownSource>({ blocks: [], end: "" });
  const markdown = useRef<string>(undefined);
  const onKey = useRef<(event: KeyboardEvent) => boolean>(() => false);
  const list = useRef<HTMLDivElement>(null);
  // Tiptap keeps the first options, so the extension calls through the ref.
  const [extensions] = useState(() => [
    ...markdownExtensions(EntityLinkWithChip),
    MarkdownKeys.configure({
      onKey: (event) => onKey.current(event),
      onLink: () => {
        setLinkOpen(true);
        return true;
      },
    }),
  ]);
  const editor = useEditor({
    immediatelyRender: false,
    extensions,
    editable: !disabled,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": `${id}-label`,
        class: cn(
          richTextClass,
          "[&_pre]:my-2 [&_pre]:whitespace-pre-wrap [&_pre]:rounded-xs [&_pre]:bg-muted [&_pre]:p-2 [&_pre]:font-mono [&_pre]:text-sm",
        ),
      },
    },
    onUpdate: ({ editor: current }) => {
      const next = createMarkdownCodec(current.schema).serialize(
        current.state.doc,
        source.current,
      );
      if (next === markdown.current) return;
      markdown.current = next;
      onChange?.(next);
    },
  });

  useEffect(() => {
    if (!editor || value === markdown.current) return;
    const parsed = createMarkdownCodec(editor.schema).parse(value);
    source.current = parsed.source;
    markdown.current = value;
    const { state, view } = editor;
    const tr = state.tr
      .replaceWith(0, state.doc.content.size, parsed.doc.content)
      .setMeta("addToHistory", false)
      .setMeta("preventAutolink", true)
      .setMeta("preventUpdate", true);
    const cursor = Math.min(state.selection.from, tr.doc.content.size);
    view.dispatch(tr.setSelection(TextSelection.near(tr.doc.resolve(cursor))));
  }, [editor, value]);
  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  const trigger = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      current ? (triggerKey.getState(current.state) ?? null) : null,
  });
  const entityMenu = trigger?.kind === "entity" && !!searchEntities;
  const search = useEntitySearch(
    entityMenu && !trigger.dismissed ? trigger.query : null,
    searchEntities,
  );
  let items: MenuItem[] = [];
  if (entityMenu)
    items = (search.results ?? []).map((entity) => ({
      key: entity.ref,
      label: entity.title,
      detail: [
        entityTypes?.[entity.type]?.label ?? entity.type,
        entity.subtitle,
      ]
        .filter(Boolean)
        .join(" · "),
      icon: entityTypes?.[entity.type]?.icon ?? Link2,
      run: (current, range) => {
        const next = current.state.doc.textBetween(
          range.to,
          current.state.doc.resolve(range.to).end(),
        )[0];
        replaceTrigger(current, range)
          .insertContent([
            { type: "entityLink", attrs: { ref: entity.ref } },
            ...(next && !/\w/.test(next) ? [] : [{ type: "text", text: " " }]),
          ])
          .run();
      },
    }));
  else if (trigger?.kind === "block")
    items = [
      ...blockOptions(labels),
      ...(searchEntities
        ? [
            {
              key: "entity",
              label: labels.entityLink,
              detail: labels.entityShortcut,
              icon: Link2,
              run: (current: Editor, range: Trigger) =>
                void replaceTrigger(current, range).insertContent("[[").run(),
            },
          ]
        : []),
      {
        key: "link",
        label: labels.webLink,
        detail: keys("⌘K"),
        icon: Globe,
        run: (current: Editor, range: Trigger) => {
          replaceTrigger(current, range).run();
          setLinkOpen(true);
        },
      },
    ].filter((item) => plain(item.label).includes(plain(trigger.query)));
  const open =
    !!trigger &&
    !trigger.dismissed &&
    !disabled &&
    (entityMenu || items.length > 0);
  // A different menu or query starts again from its first item.
  const menu = open ? `${trigger.from}:${trigger.query}` : "";
  const index =
    active.menu === menu ? Math.min(active.index, items.length - 1) : 0;

  const dismiss = () => {
    if (editor)
      editor.view.dispatch(editor.state.tr.setMeta(triggerKey, "dismiss"));
  };
  const choose = (item: MenuItem) => {
    if (editor && trigger) item.run(editor, trigger);
  };
  // Before the browser takes the next key: a quick arrow must see the list on screen.
  useLayoutEffect(() => {
    onKey.current = (event) => {
      const selection = editor?.state.selection;
      if (
        event.key === "Enter" &&
        selection instanceof NodeSelection &&
        selection.node.type.name === "entityLink"
      ) {
        if (resolveEntity?.(selection.node.attrs.ref))
          onOpen?.(selection.node.attrs.ref);
        return true;
      }
      if (!open || event.isComposing) return false;
      if (event.key === "Escape") {
        dismiss();
        return true;
      }
      if (!items.length) return false;
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive({
          menu,
          index: (index + step + items.length) % items.length,
        });
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        // Results of an earlier query must not be inserted for the current one.
        if (!entityMenu || !search.pending) choose(items[index]);
        return true;
      }
      return false;
    };
  });
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const attributes = {
      "aria-disabled": String(disabled),
      tabindex: disabled ? "-1" : "0",
      "aria-controls": open ? `${id}-menu` : null,
      "aria-activedescendant":
        open && items.length ? `${id}-item-${index}` : null,
    };
    for (const [name, text] of Object.entries(attributes))
      if (text === null) dom.removeAttribute(name);
      else dom.setAttribute(name, text);
    list.current
      ?.querySelector('[aria-selected="true"]')
      ?.scrollIntoView?.({ block: "nearest" });
  }, [editor, disabled, open, items.length, index, id]);

  const from = trigger?.from;
  const anchor = useMemo(
    () => ({
      current: {
        getBoundingClientRect: () => {
          if (!editor || from === undefined) return new DOMRect();
          const at = editor.view.coordsAtPos(
            Math.min(from, editor.state.doc.content.size),
          );
          return new DOMRect(at.left, at.top, 0, at.bottom - at.top);
        },
        contextElement: editor?.view.dom,
      },
    }),
    [editor, from],
  );
  const entityContext = useMemo(
    () => ({ resolveEntity, onOpen, entityTypes }),
    [resolveEntity, onOpen, entityTypes],
  );

  return (
    <div className={cn("grid min-w-0 gap-2", className)}>
      <span id={`${id}-label`} className="text-sm font-semibold">
        {label}
      </span>
      <div
        className={cn(
          "min-w-0 rounded-sm border border-input bg-background focus-within:border-ring focus-within:ring-1 focus-within:ring-ring",
          disabled && "opacity-60",
        )}
      >
        <RichTextToolbar
          editor={editor}
          label={label}
          disabled={disabled}
          linkOpen={linkOpen}
          setLinkOpen={setLinkOpen}
        />
        <EntityContext.Provider value={entityContext}>
          <EditorContent editor={editor} />
        </EntityContext.Provider>
      </div>
      <p className="text-xs text-muted-foreground">
        {searchEntities && <>{labels.entityHint} · </>}/ : {labels.blocks} ·{" "}
        {keys("⌘K")}: {labels.linkHint} · {keys("⌥⇧")}↑↓: {labels.moveBlock}
      </p>
      <Popover open={open} onOpenChange={(next) => !next && dismiss()}>
        <PopoverAnchor virtualRef={anchor} />
        <PopoverContent
          ref={list}
          id={`${id}-menu`}
          role="listbox"
          aria-label={entityMenu ? labels.entityLink : labels.insertBlock}
          className="max-h-72 w-96 overflow-y-auto p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          // The text keeps the focus, so a focus or click there is not "outside".
          onInteractOutside={(event) => {
            if (editor?.view.dom.contains(event.target as HTMLElement))
              event.preventDefault();
          }}
          // Keep the cursor in the text while the mouse is used.
          onMouseDown={(event) => event.preventDefault()}
        >
          {items.map((item, position) => (
            <div
              key={item.key}
              id={`${id}-item-${position}`}
              role="option"
              aria-selected={position === index}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-xs px-2 py-1.5 text-sm",
                position === index && "bg-muted",
              )}
              onMouseMove={() => setActive({ menu, index: position })}
              onClick={() => choose(item)}
            >
              <item.icon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
              />
              <span className="line-clamp-2 min-w-0 flex-1">{item.label}</span>
              <span className="max-w-[45%] shrink-0 truncate text-xs text-muted-foreground">
                {item.detail}
              </span>
            </div>
          ))}
          {!items.length && (
            <p
              role="status"
              className="px-2 py-1.5 text-sm text-muted-foreground"
            >
              {search.pending
                ? labels.searching
                : search.failed
                  ? labels.searchError
                  : labels.noResults}
            </p>
          )}
        </PopoverContent>
      </Popover>
    </div>
  );
}
