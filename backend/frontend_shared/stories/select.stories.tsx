import preview, { describe } from "../.storybook/preview";
import SelectExample from "../examples/components/select";
import { Select } from "../src";

const meta = preview.meta({
  title: "Űrlap/Select",
  component: Select,
  parameters: describe("select"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <SelectExample /> });
