import preview, { describe } from "../.storybook/preview";
import SeparatorExample from "../examples/components/separator";
import { Separator } from "../src";

const meta = preview.meta({
  title: "Tartalom/Separator",
  component: Separator,
  parameters: describe("separator"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SeparatorExample /> });
