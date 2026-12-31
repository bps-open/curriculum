import preview, { describe } from "../.storybook/preview";
import DensityExample from "../examples/components/density";

const meta = preview.meta({
  title: "01 Alapok/Sűrűség",
  id: "alapok-sűrűség",
  parameters: describe("density"),
});

export const Example = meta.story({ name: "Levegős, sűrű és admin", render: () => <DensityExample /> });
