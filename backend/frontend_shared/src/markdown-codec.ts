import MarkdownIt from "markdown-it";
import { MarkdownParser, MarkdownSerializer } from "prosemirror-markdown";
import type { Node, Schema } from "@tiptap/pm/model";

/** `[[type/id]]`, `[[type/id#fragment]]`, `[[type/id|label]]`; a bare root is a single word. */
const LINK =
  "\\[\\[([a-z]+(?:/[a-z0-9]+(?:-[a-z0-9]+)*)?(?:#[a-z0-9]+(?:-[a-z0-9]+)*)?)(?:\\|([^\\]\\n]+))?\\]\\]";
export const entityLinkPattern = (flags = "") => new RegExp(LINK, flags);
const linkAtCursor = entityLinkPattern("y");

export function formatEntityLink(ref: string, label?: string | null) {
  return `[[${ref}${label ? "|" + label : ""}]]`;
}

const tokenizer = new MarkdownIt("commonmark").enable("table");
tokenizer.inline.ruler.before("link", "entity_link", (state, silent) => {
  linkAtCursor.lastIndex = state.pos;
  const match = linkAtCursor.exec(state.src);
  if (!match) return false;
  if (!silent) {
    const token = state.push("entity_link", "", 0);
    token.content = match[0];
    token.meta = { ref: match[1], label: match[2] ?? null };
  }
  state.pos += match[0].length;
  return true;
});
tokenizer.renderer.rules.entity_link = (tokens, index) =>
  tokenizer.utils.escapeHtml(tokens[index].content);

type Block = { node: Node; text: string; gap: string };
/** The loaded Markdown, cut into top-level blocks. `gap` is the whitespace before a block. */
export type MarkdownSource = { blocks: Block[]; end: string };

/** The list marker that starts a serialized block, to keep neighbouring lists apart. */
const marker = (text: string) =>
  /^\s*(?:([-*+])|\d+([.)]))(?:\s|$)/.exec(text)?.slice(1).join("");

export function createMarkdownCodec(schema: Schema) {
  const listAttrs = (
    tokens: { type: string; hidden: boolean }[],
    i: number,
  ) => ({
    tight: tokens.slice(i + 1).find((t) => t.type !== "list_item_open")?.hidden,
  });
  const parser = new MarkdownParser(schema, tokenizer, {
    paragraph: { block: "paragraph" },
    blockquote: { block: "blockquote" },
    list_item: { block: "listItem" },
    bullet_list: {
      block: "bulletList",
      getAttrs: (_, tokens, i) => listAttrs(tokens, i),
    },
    ordered_list: {
      block: "orderedList",
      getAttrs: (token, tokens, i) => ({
        start: Number(token.attrGet("start") ?? 1),
        ...listAttrs(tokens, i),
      }),
    },
    heading: {
      block: "heading",
      getAttrs: (token) => {
        if (token.tag !== "h2" && token.tag !== "h3")
          throw new Error("Unsupported heading level");
        return { level: Number(token.tag[1]) };
      },
    },
    hardbreak: { node: "hardBreak" },
    softbreak: { node: "softBreak" },
    entity_link: {
      node: "entityLink",
      getAttrs: (token) => token.meta as { ref: string },
    },
    em: { mark: "italic" },
    strong: { mark: "bold" },
    link: {
      mark: "link",
      getAttrs: (token) => ({
        href: token.attrGet("href"),
        title: token.attrGet("title"),
      }),
    },
  });

  let otherMarker = false;
  const isBreak = (node: Node | null) =>
    node?.type.name === "hardBreak" || node?.type.name === "softBreak";
  const lineBreak =
    (text: string): MarkdownSerializer["nodes"][string] =>
    (state, _node, parent, index) => {
      // A break at either edge of a block has no Markdown form.
      let first = 0;
      let last = parent.childCount - 1;
      while (first <= last && isBreak(parent.child(first))) first++;
      while (last >= first && isBreak(parent.child(last))) last--;
      if (index > first && index < last) state.write(text);
    };
  const serializer = new MarkdownSerializer(
    {
      paragraph(state, node) {
        state.renderInline(node);
        state.closeBlock(node);
      },
      blockquote(state, node) {
        state.wrapBlock("> ", null, node, () => state.renderContent(node));
      },
      listItem: (state, node) => state.renderContent(node),
      bulletList(state, node) {
        const bullet = otherMarker ? "* " : "- ";
        state.renderList(node, "  ", () => bullet);
      },
      orderedList(state, node) {
        const end = otherMarker ? ") " : ". ";
        const width = String(node.attrs.start + node.childCount - 1).length + 2;
        state.renderList(node, " ".repeat(width), (i) =>
          (node.attrs.start + i + end).padStart(width),
        );
      },
      heading(state, node) {
        state.write("#".repeat(node.attrs.level) + " ");
        state.renderInline(node, false);
        state.closeBlock(node);
      },
      rawMarkdown(state, node) {
        state.text(node.textContent, false);
        state.closeBlock(node);
      },
      // Two spaces rather than a backslash: the PDF renderer knows only this form.
      hardBreak: lineBreak("  \n"),
      softBreak: lineBreak("\n"),
      entityLink: (state, node) =>
        state.write(formatEntityLink(node.attrs.ref, node.attrs.label)),
      text(state, node, parent, index) {
        const last = index === parent.childCount - 1;
        const text = last ? node.text!.trimEnd() : node.text!;
        // The serializer escapes line-start syntax only at the start of a block.
        const afterBreak = index > 0 && isBreak(parent.child(index - 1));
        if (afterBreak) state.text(state.esc(text.trimStart(), true), false);
        else state.text(index ? text : text.trimStart());
      },
    },
    {
      italic: {
        open: "*",
        close: "*",
        mixable: true,
        expelEnclosingWhitespace: true,
      },
      bold: {
        open: "**",
        close: "**",
        mixable: true,
        expelEnclosingWhitespace: true,
      },
      link: {
        // Never as <autolink>: that form shows a decoded address instead of the text.
        open: "[",
        close: (_state, mark) =>
          `](${mark.attrs.href.replace(/[()"]/g, "\\$&")}${mark.attrs.title ? ` "${mark.attrs.title.replace(/"/g, '\\"')}"` : ""})`,
        mixable: true,
      },
    },
    {
      hardBreakNodeName: "hardBreak",
      // HTML, entities, "1)", setext underlines, "___" and a closing heading "#" typed as text.
      escapeExtraCharacters:
        /(?<=_)_|<(?=[a-z/!?])|&(?=#?\w+;)|(?<=^\s*\d{1,9})[.)](?=\s|$)|^=|^\+$|#(?=\s*$)/gi,
    },
  );

  const render = (node: Node, other = false) => {
    otherMarker = other;
    return serializer
      .serialize(schema.topNodeType.create(null, node))
      .trimEnd();
  };

  /** Keep a block as raw Markdown unless the editor can write back the same content. */
  function parseBlock(text: string): Node {
    try {
      const content = parser.parse(text);
      if (
        content.childCount === 1 &&
        tokenizer.render(render(content.child(0))) === tokenizer.render(text)
      )
        return content.child(0);
    } catch {
      // The parser throws on syntax outside the supported set.
    }
    return schema.nodes.rawMarkdown.create(null, schema.text(text));
  }

  function parse(markdown: string): { doc: Node; source: MarkdownSource } {
    const lines = markdown.match(/[^\n]*\n|[^\n]+$/g) ?? [];
    const env: Parameters<typeof tokenizer.parse>[1] = {};
    const ranges = tokenizer
      .parse(markdown, env)
      .filter((token) => token.level === 0 && token.nesting >= 0 && token.map)
      .map((token) => token.map!);
    // A reference definition has no block of its own and affects the others: keep all of it raw.
    if (Object.keys(env.references ?? {}).length)
      ranges.splice(0, ranges.length, [0, lines.length]);
    const blocks: Block[] = [];
    let offset = 0;
    for (const [from, to] of ranges) {
      const start = lines.slice(0, from).join("").length;
      const text = lines.slice(from, to).join("").trimEnd();
      blocks.push({
        node: parseBlock(text),
        text,
        gap: markdown.slice(offset, start),
      });
      offset = start + text.length;
    }
    return {
      doc: schema.topNodeType.create(
        null,
        blocks.length
          ? blocks.map((block) => block.node)
          : schema.nodes.paragraph.create(),
      ),
      source: { blocks, end: markdown.slice(offset) },
    };
  }

  /** Untouched blocks keep their original text byte for byte; only edited ones are rewritten. */
  function serialize(doc: Node, source: MarkdownSource): string {
    let result = "";
    let previous = -1;
    let previousNode: Node | undefined;
    let previousText = "";
    doc.forEach((node) => {
      const same = (block?: Block) => !!block && block.node.eq(node);
      let index = same(source.blocks[previous + 1])
        ? previous + 1
        : source.blocks.findIndex(same);
      let text = index < 0 ? render(node) : source.blocks[index].text;
      if (!text.trim()) return;
      const follows = index >= 0 && index === previous + 1;
      if (
        !follows &&
        previousNode?.type === node.type &&
        marker(text) &&
        marker(text) === marker(previousText)
      ) {
        text = render(node);
        if (marker(text) === marker(previousText)) text = render(node, true);
        index = -1;
      }
      const gap = follows ? source.blocks[index].gap : "\n\n";
      result += previousNode || follows ? gap + text : text;
      previous = index < 0 ? -2 : index;
      previousNode = node;
      previousText = text;
    });
    return result || !source.blocks.length ? result + source.end : "";
  }

  return { parse, serialize };
}
