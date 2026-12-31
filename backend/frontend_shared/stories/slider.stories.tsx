import preview, { describe } from "../.storybook/preview";
import SliderExample from "../examples/components/slider";
import { Slider } from "../src";

const meta = preview.meta({
  title: "Űrlap/Slider",
  component: Slider,
  parameters: describe("slider"),
  args: { "aria-label": "Fókusz", defaultValue: [50] },
});

export const Default = meta.story({ name: "Alap" });
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SliderExample /> });
