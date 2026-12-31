import preview, { describe } from "../.storybook/preview";
import DraftAndPublishExample from "../examples/components/draft-and-publish";

const meta = preview.meta({
  title: "Navigáció és oldal/Piszkozat és közzététel",
  parameters: {
    ...describe("draft-and-publish"),
    layout: "fullscreen",
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <DraftAndPublishExample /> });
