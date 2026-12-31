import preview, { describe } from "../.storybook/preview";
import DropdownMenuExample from "../examples/components/dropdown-menu";
import { DropdownMenu } from "../src";

const meta = preview.meta({
  title: "Műveletek/DropdownMenu",
  component: DropdownMenu,
  parameters: describe("dropdown-menu"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <DropdownMenuExample /> });
