import preview, { describe } from "../.storybook/preview";
import TokensExample from "../examples/components/tokens";

const meta = preview.meta({
  title: "Alapok/Színek és tipográfia",
  parameters: describe("tokens"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <TokensExample /> });
