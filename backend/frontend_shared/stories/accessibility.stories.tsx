import preview, { describe } from "../.storybook/preview";
import AccessibilityExample from "../examples/components/accessibility";

const meta = preview.meta({
  title: "01 Alapok/Akadálymentesség",
  id: "accessibility",
  parameters: describe("accessibility"),
});

export const Example = meta.story({ name: "Állapotok szürkében, bejárás billentyűzettel", render: () => <AccessibilityExample /> });
