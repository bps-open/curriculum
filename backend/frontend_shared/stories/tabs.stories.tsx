import preview, { describe } from "../.storybook/preview";
import TabsExample from "../examples/components/tabs";
import { Tabs } from "../src";

const meta = preview.meta({
  title: "Navigáció és oldal/Tabs",
  component: Tabs,
  parameters: describe("tabs"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <TabsExample /> });
