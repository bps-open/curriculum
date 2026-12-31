import preview, { describe } from "../.storybook/preview";
import CheckboxExample from "../examples/components/checkbox";
import { Checkbox } from "../src";

const meta = preview.meta({
  title: "Űrlap/Checkbox",
  component: Checkbox,
  parameters: describe("checkbox"),
  args: { "aria-label": "Ellenőriztem a tartalmat" },
});

export const Unchecked = meta.story({ name: "Üres" });
export const Checked = meta.story({ name: "Bejelölve", args: { defaultChecked: true } });
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <CheckboxExample /> });
