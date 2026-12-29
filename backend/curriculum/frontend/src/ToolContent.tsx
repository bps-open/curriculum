import { marked } from "marked";
import { wikiLinks } from "./model";
import { readingScope, scopeSearch } from "./api";
import DOMPurify from "dompurify";
import { curriculumImagePath } from "./CurriculumImages";

export function isHtml(value: string) {
  return /^\s*<(?:!doctype html|[a-z][\w-]*[\s/>])/i.test(value);
}

export function cleanHtml(value: string) {
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS:
      "p br hr div span blockquote pre code strong b i em u s sub sup h1 h2 h3 h4 h5 h6 ol ul li a img figure figcaption table caption thead tbody tfoot tr th td details summary".split(
        " ",
      ),
    ALLOWED_ATTR: "href src title alt colspan rowspan start".split(" "),
    ALLOW_DATA_ATTR: false,
  });
}

function toolScope() {
  return document.getElementById("curriculum-app")?.dataset.mode === "editor"
    ? "preview"
    : readingScope(window.location.search);
}

export function ToolHtml({
  value,
  href,
  title,
}: {
  value: string;
  href?: string | ((ref: string) => string);
  title?: (ref: string) => string | undefined;
}) {
  // Keep the stored wiki references portable between editor, reader and static export.
  const html = href
    ? value.replace(/\[\[[^<>\]]+\]\]/g, (token) => {
        const link = wikiLinks(token, href, title);
        return link === token
          ? token
          : marked.parseInline(link, { async: false });
      })
    : value;
  const template = document.createElement("template");
  template.innerHTML = cleanHtml(html);
  for (const image of template.content.querySelectorAll("img")) {
    const path = curriculumImagePath(image.getAttribute("src") ?? "");
    if (path) image.src = path + scopeSearch(toolScope());
  }
  return (
    <div
      className="prose"
      dangerouslySetInnerHTML={{ __html: cleanHtml(template.innerHTML) }}
    />
  );
}

type Group = {
  title: string;
  prompt?: string;
  questions: (string | { text: string; rulerSkill?: string })[];
};

type Context = string | { context: string; purpose?: string };

function paragraph(value: string) {
  const node = document.createElement("p");
  node.textContent = value;
  return node.innerHTML.replace(/\n/g, "<br>");
}

function list(items: string[]) {
  return (
    "<ul>" +
    items.map((item) => "<li>" + paragraph(item) + "</li>").join("") +
    "</ul>"
  );
}

export function asHtml(body: string) {
  return isHtml(body) ? body : cleanHtml(marked.parse(body, { async: false }));
}

// Normalize both sides of a draft merge. Loading a legacy tool never creates a revision.
export function toolDocument<T extends Record<string, any>>(entity: T): T {
  if (entity.type !== "tool") return entity;
  const { questionGroups, usageContexts, tips, ...rest } = entity;
  if (!questionGroups && !usageContexts && !tips) return entity;
  const blocks = [asHtml(entity.body ?? "")];
  for (const group of (questionGroups ?? []) as Group[]) {
    blocks.push("<h2>" + paragraph(group.title) + "</h2>");
    if (group.prompt) blocks.push("<p>" + paragraph(group.prompt) + "</p>");
    blocks.push(
      list(
        group.questions.map((q) =>
          typeof q === "string"
            ? q
            : q.text + (q.rulerSkill ? " (" + q.rulerSkill + ")" : ""),
        ),
      ),
    );
  }
  if (usageContexts?.length)
    blocks.push(
      "<h2>Használat</h2>",
      list(
        usageContexts.map((c: Context) =>
          typeof c === "string"
            ? c
            : [c.context, c.purpose].filter(Boolean).join(" – "),
        ),
      ),
    );
  if (tips?.length) blocks.push("<h2>Tippek</h2>", list(tips));
  const body = blocks.filter(Boolean).join("\n");
  return { ...rest, ...(body ? { body } : {}) } as T;
}

type Resource = { url?: string; title?: string; visibility?: string };
export function ResourceLinks({ resources }: { resources: Resource[] }) {
  const scope = toolScope();
  return (
    <ul className="grid gap-2">
      {resources.map(({ url, title, visibility }, i) => {
        if (!url || !/^https?:\/\//i.test(url)) return null;
        const local =
          curriculumImagePath(url) ??
          /^https:\/\/admin\.budapestschool\.org(\/curriculum\/attachments\/[^/]+\/[a-f0-9]{64}\/)$/.exec(
            url,
          )?.[1];
        return (
          <li key={i}>
            <a
              className="text-link underline"
              href={local ? local + scopeSearch(scope) : url}
              download={local ? title : undefined}
              target="_blank"
              rel="noopener noreferrer"
            >
              {title || url}
            </a>
            {visibility === "internal" && " · Belső"}
          </li>
        );
      })}
    </ul>
  );
}
