import preview, { describe } from "../.storybook/preview";
import TodayExample from "../examples/components/today";

const meta = preview.meta({
  title: "Tanulás/Mai teendők",
  parameters: {
    ...describe("today"),
    layout: "fullscreen",
  },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <TodayExample /> });
