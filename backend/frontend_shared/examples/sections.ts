/** One order and one wording for the Storybook pages and the Markdown files. */
import { entries, pages, type CatalogEntry, type Comparison } from "./catalog.ts";

export type Section = { title: string; body: string };

/** Replaces `{id}` with a link to that page. An unknown id is a mistake in the text. */
export function expand(text: string, link: (id: string) => string) {
  return text.replaceAll(/(?<![=`])\{([a-z][\w-]*)\}/g, (_, id: string) => {
    const page = entries.find((entry) => entry.id === id) ?? pages.find((item) => item.id === id);
    if (!page) throw new Error(`Unknown page in the catalogue: {${id}}`);
    return `[${page.title}](${link(id)})`;
  });
}

const bullets = (items: string[]) => items.map((item) => `- ${item}`).join("\n");
const steps = (items: string[]) => items.map((item, index) => `${index + 1}. ${item}`).join("\n");

/** The patterns, templates and experiences built with this entry. */
export const usedIn = (entry: CatalogEntry) =>
  entries.filter(({ parts }) => parts?.includes(entry.id)).map(({ id }) => id);

const links = (ids: string[]) =>
  bullets(
    ids.map((id) => {
      const page = entries.find((item) => item.id === id) ?? pages.find((item) => item.id === id)?.guide;
      // The first sentence says enough to choose.
      const text = page?.description.match(/^.*?[.:](?= |$)/)?.[0].replace(/:$/, ".") ?? "";
      return `{${id}}: ${text}`;
    }),
  );

const table = (rows: [string, string][]) =>
  ["| Billentyű | Hatás |", "| --- | --- |", ...rows.map(([keys, effect]) => `| ${keys} | ${effect} |`)].join("\n");

const section = (title: string, body: string | false | undefined): Section[] =>
  body ? [{ title, body }] : [];

/** Above the live example: what to look at. */
export const introOf = (entry: CatalogEntry): Section[] =>
  [
    ...section("Cél", entry.goal),
    ...section("Következő lépés", entry.next),
    ...section("Miért ilyen sűrű?", entry.goal && entry.density),
    ...section("Próbáld ki", entry.steps && steps(entry.steps)),
  ];

/** A decision in the Markdown files; Storybook lays the same data out in columns. */
export const comparisonMarkdown = ({ title, problem, options }: Comparison) =>
  [
    `## ${title}`,
    problem,
    options
      .map(
        ({ id, when, example, tradeoff }) =>
          `- **{${id}}**: ${when}\n  - Például: ${example}\n  - Cserébe: ${tradeoff}`,
      )
      .join("\n"),
  ].join("\n\n");

/** Next to each other in Storybook. */
export const choiceOf = (entry: CatalogEntry): Section[] => [
  ...section("Mikor használd", entry.use && bullets(entry.use)),
  ...section("Mikor válassz mást", entry.avoid && bullets(entry.avoid)),
];

/** Below the variants and states. */
export function detailsOf(entry: CatalogEntry): Section[] {
  const users = usedIn(entry);
  const related = (entry.related ?? []).filter((id) => !users.includes(id));
  return [
    ...section("Szabályok", entry.rules && bullets(entry.rules)),
    ...section("Sűrűség", !entry.goal && entry.density),
    ...section("Hover, fókusz, lenyomás", entry.interaction),
    ...section("Keskeny és széles képernyőn", entry.responsive && bullets(entry.responsive)),
    ...section("Billentyűzet", entry.keyboard && table(entry.keyboard)),
    ...section("Akadálymentesség", entry.accessibility && bullets(entry.accessibility)),
    ...section("Gyakori hibák", entry.mistakes && bullets(entry.mistakes)),
    ...section("Miből épül", entry.parts && links(entry.parts)),
    ...section("Jól működik együtt", entry.combine && bullets(entry.combine)),
    ...section("Ahol használjuk", users.length > 0 && links(users)),
    ...section("Kapcsolódó oldalak", related.length > 0 && links(related)),
  ];
}
