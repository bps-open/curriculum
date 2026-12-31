import preview, { describe } from "../.storybook/preview";
import ListExample from "../examples/components/list";
import { List } from "../src";

const meta = preview.meta({
  title: "Tartalom/List",
  component: List,
  parameters: describe("list"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ListExample /> });
