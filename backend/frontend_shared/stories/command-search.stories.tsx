import preview, { describe } from "../.storybook/preview";
import CommandSearchExample from "../examples/components/command-search";
import { CommandSearch } from "../src";

const meta = preview.meta({
  title: "Műveletek/CommandSearch",
  component: CommandSearch,
  parameters: describe("command-search"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <CommandSearchExample /> });
