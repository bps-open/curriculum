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

export function ToolHtml({ value }: { value: string }) {
  return (
    <div
      className="prose"
      dangerouslySetInnerHTML={{ __html: cleanHtml(value) }}
    />
  );
}

type Group = {
  title: string;
  prompt?: string;
  questions: (string | { text: string; rulerSkill?: string })[];
};
export function Questions({ groups }: { groups: Group[] }) {
  return (
    <div className="grid gap-5">
      {groups.map((group, i) => (
        <section key={i}>
          <h3 className="font-semibold">
            {i + 1}. {group.title}
          </h3>
          {group.prompt && <p className="muted">{group.prompt}</p>}
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {group.questions?.map((q, j) => (
              <li key={j}>
                {typeof q === "string" ? (
                  q
                ) : (
                  <>
                    {q.text} {q.rulerSkill && <small>({q.rulerSkill})</small>}
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

type Resource = { url?: string; title?: string; visibility?: string };
export function ResourceLinks({ resources }: { resources: Resource[] }) {
  const scope = document.getElementById("curriculum-app")?.dataset.mode === "editor" ? "preview" : readingScope(window.location.search);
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
