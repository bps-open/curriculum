import preview, { describe } from "../.storybook/preview";
import SplitButtonExample from "../examples/components/split-button";
import { SplitButton } from "../src";

const meta = preview.meta({
  title: "Műveletek/SplitButton",
  component: SplitButton,
  parameters: describe("split-button"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SplitButtonExample /> });
