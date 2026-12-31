import preview, { describe } from "../.storybook/preview";
import LabelsExample from "../examples/components/labels";
import { LabelsProvider } from "../src";

const meta = preview.meta({
  title: "Alapok/LabelsProvider",
  component: LabelsProvider,
  parameters: describe("labels"),
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <LabelsExample /> });
