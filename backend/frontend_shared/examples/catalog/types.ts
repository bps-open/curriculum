/** What a page is about; also the folder of its Markdown file. */
export type EntryKind = "component" | "foundation" | "pattern" | "template" | "experience";

/**
 * One page of the site. Every text is Hungarian Markdown; `{id}` links to
 * another page with that page's title, both in Storybook and in the .md files.
 */
export type CatalogEntry = {
  /** The example's, the story's and the .md file's name: examples/components/<id>.tsx, stories/<id>.stories.tsx. */
  id: string;
  title: string;
  description: string;
  kind?: EntryKind;
  /** The Storybook id where it is not the entry's own id: addresses published earlier stay valid. */
  address?: string;
  /** Modules in src/ without extension; defaults to the id. */
  sources?: string[];
  /** A whole page: the example runs in its own frame, at a chosen screen width. */
  framed?: boolean;
  /** The frame's first width; desktop unless the page is made for phones. */
  screen?: "phone" | "desktop";
  /** The states need the page's whole width; otherwise two stand side by side. */
  wide?: boolean;
  /** A story that shows more in the gallery than the first one, e.g. an open dialog. */
  preview?: string;
  /** Other words people search for. */
  keywords?: string;

  use?: string[];
  /** The situation, then the better choice. */
  avoid?: string[];
  /** The task to walk through in the example. */
  steps?: string[];
  rules?: string[];
  /** Experiences: what the user wants, what comes next, and why this density. */
  goal?: string;
  next?: string;
  density?: string;
  /** Hover, focus and pressed look. */
  interaction?: string;
  responsive?: string[];
  keyboard?: [keys: string, effect: string][];
  accessibility?: string[];
  mistakes?: string[];
  /** Good company, with the reason. */
  combine?: string[];
  /** What a pattern, template or experience is built from. */
  parts?: string[];
  related?: string[];
  /** A longer text next to the story, stories/<file>, shown under the example. */
  details?: string;
};

export type Category = {
  section: string;
  /** The folder in the menu; without it the pages stand directly under the section. */
  group?: string;
  kind: EntryKind;
  entries: CatalogEntry[];
};
