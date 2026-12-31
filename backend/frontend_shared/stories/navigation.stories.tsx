import preview, { describe } from "../.storybook/preview";
import NavigationExample from "../examples/components/navigation";
import { NavigationItem } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/NavigationItem",
  component: NavigationItem,
  parameters: describe("navigation"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <NavigationExample /> });
