import preview, { describe } from "../.storybook/preview";
import PageExample from "../examples/components/page";
import { Page } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/Page",
  component: Page,
  parameters: {
    ...describe("page"),
    layout: "fullscreen",
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <PageExample /> });
