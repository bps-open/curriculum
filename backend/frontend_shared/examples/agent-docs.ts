/** llms.txt and the Markdown files, from the same texts as the Storybook pages. */
import {
  SITE_URL,
  SOURCE_URL,
  addressOf,
  catalog,
  consumerCode,
  docsPaths,
  entries,
  kindOf,
  sourcesOf,
  usage,
  pages,
  type CatalogEntry,
  type Guide,
} from "./catalog.ts";
import { choiceOf, comparisonMarkdown, detailsOf, expand, introOf } from "./sections.ts";

/** Reads a file under backend/frontend_shared. */
type Read = (path: string) => string;

export const markdownPath = (entry: CatalogEntry) => `${kindOf(entry)}s/${entry.id}.md`;
export const guidePath = (guide: Guide) => `guides/${guide.id}.md`;
export const guides = pages.flatMap(({ guide }) => guide ?? []);
const pageUrl = (id: string) => `${SITE_URL}${encodeURI(docsPaths[id])}`;
/** Agents read the Markdown; only pages without a file link to Storybook. */
const link = (id: string) => {
  const entry = entries.find((item) => item.id === id);
  const guide = guides.find((item) => item.id === id);
  if (entry) return `${SITE_URL}${markdownPath(entry)}`;
  return guide ? `${SITE_URL}${guidePath(guide)}` : pageUrl(id);
};
const text = (markdown: string) => expand(markdown, link);
const code = (source: string) => `\`\`\`tsx\n${source.trim()}\n\`\`\``;

/** The stories of a file: Storybook derives their ids from the export names. */
export const storiesOf = (source: string) =>
  [
    ...source.matchAll(/(?:\/\*\* ([^\n]*?) \*\/\n)?export const (\w+) = meta\.story\(\{\s*name: "([^"]+)"/g),
  ].map(([, description, name, title]) => ({
    title,
    description,
    id: name
      .replaceAll(/([a-z\d])([A-Z])/g, "$1-$2")
      .replaceAll(/([a-zA-Z])(\d)/g, "$1-$2")
      .toLowerCase(),
  }));

export function entryMarkdown(entry: CatalogEntry, read: Read) {
  const [, ...states] = storiesOf(read(`stories/${entry.id}.stories.tsx`));
  const section = ({ title, body }: { title: string; body: string }) => `## ${title}\n\n${text(body)}`;
  return (
    [
      `# ${entry.title}`,
      text(entry.description),
      `Élő példa: ${pageUrl(entry.id)}`,
      ...introOf(entry).map(section),
      entry.comparison && text(comparisonMarkdown(entry.comparison)),
      ...choiceOf(entry).map(section),
      `## Példa\n\n${code(consumerCode(read(`examples/components/${entry.id}.tsx`)))}`,
      states.length > 0 &&
        `## Változatok és állapotok\n\n${states
          .map(({ title, description, id }) => {
            const url = `${SITE_URL}?path=/story/${encodeURI(addressOf(entry))}--${id}`;
            return `- [${title}](${url})${description ? `: ${description}` : ""}`;
          })
          .join("\n")}`,
      entry.details && text(read(`stories/${entry.details}`).trim()),
      ...detailsOf(entry).map(section),
      ...sourcesOf(entry).map(
        (name) => `## Propok és forrás: src/${name}.tsx\n\n${code(read(`src/${name}.tsx`))}`,
      ),
    ]
      .filter(Boolean)
      .join("\n\n") + "\n"
  );
}

export const guideMarkdown = (guide: Guide) =>
  `${[
    `# ${guide.title}`,
    text(guide.description),
    `Storybook: ${pageUrl(guide.id)}`,
    ...guide.comparisons.map((comparison) => text(comparisonMarkdown(comparison))),
  ].join("\n\n")}\n`;

export const agentPrompt = `A felülethez a BPS UI könyvtárat használd (@bps/ui/react). Tartalomjegyzék: ${SITE_URL}llms.txt
1. Keresd meg a feladathoz illő mintát vagy oldalsablont (patterns/, templates/), és annak a példájából indulj ki.
2. Ha több komponens is szóba jön, a guides/ fájlok döntik el, melyik kell. Például Select vagy SearchSelect, Table vagy DataTable, SaveBar vagy PublishBar.
3. Mielőtt egy komponenst használsz, olvasd el a components/ fájlját: propok, állapotok, billentyűzet, gyakori hibák.
4. Színt, méretet és sűrűséget a foundations/ szerint válassz. Nyers színkódot és saját méretet ne írj.
5. Ne írj saját változatot olyanból, ami már van a könyvtárban. Ha valami hiányzik, jelezd.
6. A végén nézd meg a képernyőt 375 px szélesen, járd végig billentyűzettel, és ellenőrizd a betöltés, az üres és a hibás állapotot. A feliratok természetes magyar mondatok, lásd foundations/language.md.`;

/** Files published earlier under another name: they tell where the text is now. */
export const movedFiles: Record<string, string> = Object.fromEntries(
  [
    ["tokens", ["colors", "typography"]],
    ["admin-layout", ["admin-page-header", "admin-section", "description-list", "history-list", "empty-state", "detail-page"]],
    ...["density", "draft-and-publish", "today"].map((id) => [id, [id]] as const),
  ].map(([old, ids]) => [
    `components/${old}.md`,
    `Ez az oldal átkerült ide:\n\n${(ids as string[]).map((id) => `- ${text(`{${id}}`)}`).join("\n")}\n`,
  ]),
);

export function llmsIndex() {
  return (
    [
      "# BPS UI (@bps/ui)",
      "> A Budapest School közös React 19 és Tailwind CSS 4 komponenskönyvtára. A MyBPS Next és a kurikulumszerkesztő is ezt használja.",
      `A csomag nincs fent az npm-en: a bps-platform repóban helyi \`file:\` függőség, a nyilvános forrása: ${SOURCE_URL}`,
      `\`\`\`tsx\n${usage}\n\`\`\``,
      `## Így dolgozz\n\n${agentPrompt.slice(agentPrompt.indexOf("1."))}`,
      `A fájlok felépítése azonos: mikor használd, mikor válassz mást, működő példa, állapotok, billentyűzet, akadálymentesség, gyakori hibák, kapcsolódó oldalak. A komponensek fájljának végén a TypeScript-propokat tartalmazó forrás áll. Új oldal a könyvtárba: ${pageUrl("contributing")}`,
      ...catalog.map(
        ({ section, group, guide, entries }) =>
          `## ${[section, group].filter(Boolean).join(" / ")}\n\n${[
            ...(guide
              ? [`- [Melyiket válasszam?](${SITE_URL}${guidePath(guide)}): ${guide.comparisons.map(({ title }) => title).join("; ")}.`]
              : []),
            ...entries.map(
              (entry) => `- [${entry.title}](${SITE_URL}${markdownPath(entry)}): ${text(entry.description)}`,
            ),
          ].join("\n")}`,
      ),
    ].join("\n\n") + "\n"
  );
}
