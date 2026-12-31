import preview, { describe } from "../.storybook/preview";
import ReadOnlyFieldExample from "../examples/components/read-only-field";
import { ReadOnlyField } from "../src";

const meta = preview.meta({
  title: "Űrlap/ReadOnlyField",
  component: ReadOnlyField,
  parameters: describe("read-only-field"),
  args: { label: "Azonosító", value: "test-modul-1" },
  argTypes: {
    label: { control: "text" },
    value: { control: "text" },
    help: { control: "text" },
  },
});

export const Default = meta.story({ name: "Alap" });
export const WithHelp = meta.story({
  name: "Segítséggel",
  args: { help: "A rendszer adja, nem módosítható." },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <ReadOnlyFieldExample /> });
