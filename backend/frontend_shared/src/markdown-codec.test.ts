import { getSchema } from "@tiptap/react";
import type { Node } from "@tiptap/pm/model";
import { describe, expect, it } from "vitest";
import { createMarkdownCodec } from "./markdown-codec";
import { markdownExtensions } from "./markdown-extensions";

const schema = getSchema(markdownExtensions());
const { parse, serialize } = createMarkdownCodec(schema);
const rewrite = (doc: Node) => serialize(doc, { blocks: [], end: "" });
const p = (...content: (string | Node)[]) =>
  schema.nodes.paragraph.create(
    null,
    content.map((part) =>
      typeof part === "string" ? schema.text(part) : part,
    ),
  );
const doc = (...content: Node[]) => schema.topNodeType.create(null, content);

describe("Markdown round trip", () => {
  it.each([
    "## Cím\n\n### Alcím",
    "Egy **félkövér**, egy *dőlt* és egy [hivatkozás](https://example.com/a_b).",
    "- egy\n- kettő\n  - beljebb\n\n1. első\n2. második",
    "3. harmadik\n4. negyedik",
    "- laza\n\n- lista",
    "> Idézet\n>\n> - listával",
    "első sor\nmásodik sor  \nharmadik sor",
    "[[tool/test-eszkoz]] és [[concept/test|saját felirat]]",
    "[[strand/kapcsolatom-onmagammal#onm-12-1]] [[curriculum#ca-1-1|cél]]",
  ])("writes %j back the same way even when every block is edited", (text) => {
    const loaded = parse(text);
    loaded.doc.forEach((node) =>
      expect(node.type.name).not.toBe("rawMarkdown"),
    );
    expect(rewrite(loaded.doc)).toBe(text);
  });

  it("reads the link target, fragment and label separately", () => {
    const links: unknown[] = [];
    parse(
      "[[tool/test]] [[strand/a-b#onm-12-1]] [[unit/x|saját]] `[[unit/y]]` [[Rossz]]",
    );
    parse(
      "[[tool/test]] [[strand/a-b#onm-12-1]] [[unit/x|saját]] [[Rossz]]",
    ).doc.descendants((node) => {
      if (node.type.name === "entityLink") links.push(node.attrs);
    });
    expect(links).toEqual([
      { ref: "tool/test", label: null },
      { ref: "strand/a-b#onm-12-1", label: null },
      { ref: "unit/x", label: "saját" },
    ]);
  });

  it.each([
    "",
    "\n\n  bevezető szóközökkel\r\n\r\n\r\nés CRLF sorokkal\r\n",
    "* csillagos\n* lista\n\n\n\n__félkövér__ és _dőlt_  \n",
    "# Egyes cím\n\n#### Négyes\n\n---\n\n| a | b |\n|---|---|\n| 1 | 2 |",
    "![kép](https://example.com/a.png)\n\n```js\nkód  \n```\n\n<div>html</div>",
    "[szöveg][a]\n\n[a]: https://example.com",
  ])("returns untouched text %j byte for byte", (text) => {
    const { doc, source } = parse(text);
    expect(serialize(doc, source)).toBe(text);
  });

  it("keeps unsupported syntax as raw text and rewrites only the edited block", () => {
    const text = "* régi\n* lista\n\n| a |\n|---|\n\n__utolsó__\n";
    const { doc: loaded, source } = parse(text);
    expect(loaded.child(1).type.name).toBe("rawMarkdown");
    expect(
      serialize(
        doc(p("Új"), loaded.child(0), loaded.child(1), p("vége")),
        source,
      ),
    ).toBe("Új\n\n* régi\n* lista\n\n| a |\n|---|\n\nvége\n");
  });

  it.each([
    "# nem cím",
    "- nem lista",
    "1. nem lista",
    "2) nem lista",
    "2026.",
    "+",
    "> nem idézet",
    "*csillag* _aláhúzás_ ___",
    "<b>nem html</b> &amp; <3",
    "[[tool/nem-link]]",
    "[nem](link)",
    "C #",
  ])("keeps typed text %j as text", (text) => {
    const typed = doc(p(text), p("a", schema.nodes.hardBreak.create(), text));
    expect(parse(rewrite(typed)).doc.eq(typed)).toBe(true);
  });

  it("keeps two neighbouring lists apart", () => {
    const list = parse("- egy").doc.child(0);
    const lists = doc(list, list);
    expect(rewrite(lists)).toBe("- egy\n\n* egy");
    expect(parse(rewrite(lists)).doc.eq(lists)).toBe(true);
  });

  it("leaves out empty paragraphs", () => {
    const { source } = parse("szöveg");
    expect(serialize(doc(p()), source)).toBe("");
    expect(rewrite(doc(p("a"), p(), p("b")))).toBe("a\n\nb");
  });
});
