import preview, { describe } from "../.storybook/preview";
import TokensExample from "../examples/components/tokens";

const meta = preview.meta({
  title: "01 Alapok/Színek és tipográfia",
  id: "alapok-színek-és-tipográfia",
  parameters: describe("tokens"),
});

export const Example = meta.story({ name: "Színek és betűméretek", render: () => <TokensExample /> });
