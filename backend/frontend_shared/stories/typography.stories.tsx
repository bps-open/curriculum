import preview, { describe } from "../.storybook/preview";
import TypographyExample from "../examples/components/typography";

const meta = preview.meta({
  title: "01 Alapok/Tipográfia",
  id: "typography",
  parameters: describe("typography"),
});

export const Example = meta.story({ name: "Betűskála", render: () => <TypographyExample /> });
