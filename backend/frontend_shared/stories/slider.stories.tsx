import preview, { describe } from "../.storybook/preview";
import SliderExample from "../examples/components/slider";
import { Slider } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Slider",
  id: "űrlap-slider",
  component: Slider,
  parameters: describe("slider"),
  args: { "aria-label": "Fókusz", defaultValue: [50] },
});

export const Example = meta.story({ name: "Fókusz beállítása", render: () => <SliderExample /> });
export const Default = meta.story({ name: "Alap" });
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
