import preview, { describe } from "../.storybook/preview";
import LabelsExample from "../examples/components/labels";
import { LabelsProvider } from "../src";

const meta = preview.meta({
  title: "Kezdőlap/Fejlesztőknek és AI-ügynököknek/LabelsProvider",
  id: "alapok-labelsprovider",
  component: LabelsProvider,
  parameters: describe("labels"),
});

export const Example = meta.story({ name: "Magyar és angol feliratok", render: () => <LabelsExample /> });
