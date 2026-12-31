import preview, { describe } from "../.storybook/preview";
import NavigationTreeExample from "../examples/components/navigation-tree";
import { NavigationTree } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/NavigationTree",
  component: NavigationTree,
  parameters: describe("navigation-tree"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <NavigationTreeExample /> });
