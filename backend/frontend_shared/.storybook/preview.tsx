import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/react-vite";
import { entries } from "../examples/catalog";
import { DensityContext, LabelsProvider, type Density, type UILanguage } from "../src";
import "../examples/gallery.css";

/** The catalogue's Hungarian description: llms.txt uses the same text. */
export const describe = (id: string) => {
  const entry = entries.find((item) => item.id === id);
  return {
    docs: {
      description: { component: entry?.description },
      // A whole-page example needs its own viewport.
      ...(entry?.framed && { story: { inline: false, height: "640px" } }),
    },
  };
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
