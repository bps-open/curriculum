import preview, { describe } from "../.storybook/preview";
import DensityExample from "../examples/components/density";

const meta = preview.meta({
  title: "Alapok/Sűrűség",
  parameters: describe("density"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <DensityExample /> });
