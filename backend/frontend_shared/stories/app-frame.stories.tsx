import preview, { describe } from "../.storybook/preview";
import AppFrameExample from "../examples/components/app-frame";
import { AppFrame } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/AppFrame",
  component: AppFrame,
  parameters: {
    ...describe("app-frame"),
    layout: "fullscreen",
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <AppFrameExample /> });
