import preview, { describe } from "../.storybook/preview";
import CollapsibleExample from "../examples/components/collapsible";
import { Collapsible } from "../src";

const meta = preview.meta({
  title: "Műveletek/Collapsible",
  component: Collapsible,
  parameters: describe("collapsible"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <CollapsibleExample /> });
