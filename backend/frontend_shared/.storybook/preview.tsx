/// <reference types="vite/client" />
import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/react-vite";
import { consumerCode, entries } from "../examples/catalog";
import { DensityContext, LabelsProvider, type Density, type UILanguage } from "../src";
import { EntryPage } from "../stories/docs/page";
import { theme } from "./theme";
import "../examples/gallery.css";
import "../stories/docs/docs.css";

const examples = import.meta.glob<string>("../examples/components/*.tsx", {
  eager: true,
  query: "?raw",
  import: "default",
});

/** `<TabsExample />` says nothing: shows the example's own code, as a consumer writes it. */
const exampleCode = (code: string) => {
  const name = code.match(/<(\w+)Example\b/)?.[1].replaceAll(/(?<!^)([A-Z])/g, "-$1").toLowerCase();
  const example = examples[`../examples/components/${name}.tsx`];
  return example ? consumerCode(example) : code;
};

/** The docs description comes from the catalogue: the Markdown files use the same text. */
export const describe = (id: string) => {
  const entry = entries.find((item) => item.id === id);
  if (!entry) throw new Error(`Not in the catalogue: ${id}`);
  return { docs: { description: { component: entry.description } } };
};

export default definePreview({
  addons: [addonDocs(), addonA11y()],
  tags: ["autodocs"],
  globalTypes: {
    density: {
      description: "Sűrűség",
      toolbar: {
        title: "Sűrűség",
        icon: "component",
        dynamicTitle: true,
        items: [
          { value: "comfortable", title: "Levegős" },
          { value: "compact", title: "Sűrű" },
          { value: "admin", title: "Admin" },
        ],
      },
    },
    language: {
      description: "Nyelv",
      toolbar: {
        title: "Nyelv",
        icon: "globe",
        dynamicTitle: true,
        items: [
          { value: "hu", title: "Magyar" },
          { value: "en", title: "English" },
        ],
      },
    },
  },
  parameters: {
    docs: {
      theme,
      page: EntryPage,
      toc: { title: "Ezen az oldalon", headingSelector: "h2" },
      source: { transform: exampleCode },
    },
  },
  initialGlobals: { density: "comfortable", language: "hu" },
  decorators: [
    (Story, { globals }) => {
      const density = globals.density as Density;
      const language = globals.language as UILanguage;
      return (
        <DensityContext.Provider value={density}>
          <div data-density={density} lang={language}>
            <LabelsProvider language={language}>
              <Story key={language} />
            </LabelsProvider>
          </div>
        </DensityContext.Provider>
      );
    },
  ],
});
