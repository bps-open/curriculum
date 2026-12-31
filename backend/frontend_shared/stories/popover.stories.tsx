import preview, { describe } from "../.storybook/preview";
import PopoverExample from "../examples/components/popover";
import { Popover } from "../src";

const meta = preview.meta({
  title: "Műveletek/Popover",
  component: Popover,
  parameters: describe("popover"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <PopoverExample /> });
