import preview, { describe } from "../.storybook/preview";
import ColorsExample from "../examples/components/colors";

const meta = preview.meta({
  title: "01 Alapok/Színek",
  id: "alapok-színek-és-tipográfia",
  parameters: describe("colors"),
});

export const Example = meta.story({ name: "Szerepek és mért kontraszt", render: () => <ColorsExample /> });
