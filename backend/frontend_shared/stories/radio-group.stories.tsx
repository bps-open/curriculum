import preview, { describe } from "../.storybook/preview";
import RadioGroupExample from "../examples/components/radio-group";
import { RadioGroup } from "../src";

const meta = preview.meta({
  title: "Űrlap/RadioGroup",
  component: RadioGroup,
  parameters: describe("radio-group"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <RadioGroupExample /> });
