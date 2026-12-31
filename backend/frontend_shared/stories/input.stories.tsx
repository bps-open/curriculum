import preview, { describe } from "../.storybook/preview";
import InputExample from "../examples/components/input";
import { Input } from "../src";

const meta = preview.meta({
  title: "Űrlap/Input és Textarea",
  component: Input,
  parameters: describe("input"),
  args: { "aria-label": "Cím", placeholder: "Adj címet a feladatnak" },
});

export const Empty = meta.story({ name: "Üres" });
export const Invalid = meta.story({
  name: "Hibás",
  args: { "aria-invalid": true, defaultValue: "?" },
});
export const Disabled = meta.story({
  name: "Tiltott",
  args: { disabled: true, defaultValue: "Mentés közben nem szerkeszthető" },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <InputExample /> });
