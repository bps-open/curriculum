import preview, { describe } from "../.storybook/preview";
import SheetExample from "../examples/components/sheet";
import { Sheet } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/Sheet",
  component: Sheet,
  parameters: describe("sheet"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SheetExample /> });
