import preview, { describe } from "../.storybook/preview";
import IconsExample from "../examples/components/icons";

const meta = preview.meta({
  title: "01 Alapok/Ikonok",
  id: "icons",
  parameters: describe("icons"),
});

export const Example = meta.story({ name: "Méretek és jelentések", render: () => <IconsExample /> });
