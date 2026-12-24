import {
  Extension,
  InputRule,
  Node,
  nodePasteRule,
  type Editor,
} from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, type EditorState } from "@tiptap/pm/state";
import { richTextLink } from "./rich-text-toolbar";
import { entityLinkPattern, formatEntityLink } from "./markdown-codec";

/** A source line end inside a paragraph: reads as a space, is written back as a line end. */
const SoftBreak = Node.create({
  name: "softBreak",
  group: "inline",
  inline: true,
  selectable: false,
  parseHTML: () => [{ tag: "span[data-soft-break]" }],
  renderHTML: () => ["span", { "data-soft-break": "" }, " "],
  renderText: () => "\n",
});

/** Markdown outside the supported set, shown and kept as source text. */
const RawMarkdown = Node.create({
  name: "rawMarkdown",
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  parseHTML: () => [
    { tag: "pre[data-raw-markdown]", preserveWhitespace: "full" },
  ],
  renderHTML: () => [
    "pre",
    { "data-raw-markdown": "", title: "Nyers Markdown" },
    0,
  ],
});

export const EntityLink = Node.create({
  name: "entityLink",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({
    ref: {
      default: "",
      parseHTML: (element) => element.getAttribute("data-entity-ref"),
      renderHTML: ({ ref }) => ({ "data-entity-ref": ref }),
    },
    label: {
      default: null,
      parseHTML: (element) => element.getAttribute("data-entity-label"),
      renderHTML: ({ label }) => (label ? { "data-entity-label": label } : {}),
    },
  }),
  parseHTML: () => [{ tag: "span[data-entity-ref]" }],
  renderHTML: ({ node, HTMLAttributes }) => [
    "span",
    HTMLAttributes,
    formatEntityLink(node.attrs.ref, node.attrs.label),
  ],
  renderText: ({ node }) => formatEntityLink(node.attrs.ref, node.attrs.label),
  addInputRules() {
    return [
      new InputRule({
        find: new RegExp(entityLinkPattern().source + "$"),
        handler: ({ state, range, match }) => {
          state.tr.replaceWith(
            range.from,
            range.to,
            this.type.create({ ref: match[1], label: match[2] ?? null }),
          );
        },
      }),
    ];
  },
  addPasteRules() {
    return [
      nodePasteRule({
        find: entityLinkPattern("g"),
        type: this.type,
        getAttributes: (match) => ({ ref: match[1], label: match[2] ?? null }),
      }),
    ];
  },
});

const isBlockParent = (node: ProseMirrorNode) =>
  ["doc", "bulletList", "orderedList"].includes(node.type.name);

/** Swap the selected blocks (or list items) with their neighbour, keeping the selection. */
export function moveBlock(editor: Editor, direction: -1 | 1) {
  return editor.commands.command(({ state, tr }) => {
    const { $from, $to } = state.selection;
    const range = $from.blockRange($to, isBlockParent);
    const neighbour = range?.parent.maybeChild(
      direction < 0 ? range.startIndex - 1 : range.endIndex,
    );
    if (!range || !neighbour) return false;
    const size = neighbour.nodeSize;
    if (direction < 0)
      tr.insert(range.end, neighbour).delete(range.start - size, range.start);
    else tr.delete(range.end, range.end + size).insert(range.start, neighbour);
    tr.scrollIntoView();
    return true;
  });
}

export type Trigger = {
  kind: "block" | "entity";
  from: number;
  to: number;
  query: string;
  dismissed?: boolean;
};
export const triggerKey = new PluginKey<Trigger | null>("markdownTrigger");

/** The `/`, `[[` or `@` command text right before the cursor. */
function findTrigger(state: EditorState): Trigger | null {
  const { $from, empty } = state.selection;
  if (!empty || !$from.parent.isTextblock || $from.parent.type.spec.code)
    return null;
  // One placeholder per inline node keeps text offsets equal to positions.
  const before = $from.parent.textBetween(0, $from.parentOffset, "", "￼");
  const match =
    /(?:^|[\s￼])(\/)([^\s/￼]{0,30})$/.exec(before) ??
    /(\[\[)(?!\s)([^[\]￼]{0,80})$/.exec(before) ??
    /(?:^|[\s(￼])(@)(?!\s)([^@￼]{0,80})$/.exec(before);
  if (!match) return null;
  return {
    kind: match[1] === "/" ? "block" : "entity",
    from: $from.pos - match[1].length - match[2].length,
    to: $from.pos,
    query: match[2],
  };
}

type Options = {
  onKey: (event: KeyboardEvent) => boolean;
  onLink: () => boolean;
};
const MarkdownKeys = Extension.create<Options>({
  name: "markdownKeys",
  // Before the list and paragraph keymaps, so an open menu gets Enter and Tab first.
  priority: 1000,
  addOptions: () => ({ onKey: () => false, onLink: () => false }),
  addKeyboardShortcuts() {
    return {
      "Mod-k": () => this.options.onLink(),
      // Always handled: the browser would otherwise extend the selection.
      "Alt-Shift-ArrowUp": () => moveBlock(this.editor, -1) || true,
      "Alt-Shift-ArrowDown": () => moveBlock(this.editor, 1) || true,
    };
  },
  addProseMirrorPlugins() {
    return [
      new Plugin<Trigger | null>({
        key: triggerKey,
        state: {
          init: () => null,
          apply(tr, previous, _old, state) {
            const next = findTrigger(state);
            if (!next) return null;
            if (tr.getMeta(triggerKey) === "dismiss")
              return { ...next, dismissed: true };
            if (previous?.from === next.from)
              return { ...next, dismissed: previous.dismissed };
            // Moving the cursor next to an existing "@" must not open a menu.
            return tr.docChanged && !tr.getMeta("preventUpdate") ? next : null;
          },
        },
        props: {
          handleKeyDown: (_view, event) => this.options.onKey(event),
        },
      }),
    ];
  },
});

const tight = {
  tight: {
    default: true,
    parseHTML: (element: HTMLElement) =>
      !element.querySelector(":scope > li > p + p"),
    rendered: false,
  },
};
const TightLists = Extension.create({
  name: "tightLists",
  addGlobalAttributes: () => [
    { types: ["bulletList", "orderedList"], attributes: tight },
  ],
});

export const markdownExtensions = (entityLink: Node = EntityLink) => [
  StarterKit.configure({
    code: false,
    codeBlock: false,
    strike: false,
    underline: false,
    horizontalRule: false,
    heading: { levels: [2, 3] },
    trailingNode: false,
    link: richTextLink,
  }),
  TightLists,
  SoftBreak,
  RawMarkdown,
  entityLink,
];
export { MarkdownKeys };
