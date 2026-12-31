import preview, { describe } from "../.storybook/preview";
import SpacingExample from "../examples/components/spacing";

const meta = preview.meta({
  title: "01 Alapok/Térközök és méretek",
  id: "spacing",
  parameters: describe("spacing"),
});

export const Example = meta.story({ name: "Térközök, gomb- és sormagasság", render: () => <SpacingExample /> });
