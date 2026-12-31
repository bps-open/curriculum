import preview, { describe } from "../.storybook/preview";
import BadgeExample from "../examples/components/badge";
import { Badge } from "../src";

const meta = preview.meta({
  title: "Visszajelzés/Badge",
  component: Badge,
  parameters: describe("badge"),
  args: { children: "Tervezet" },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "outline", "success", "info", "warning", "destructive"],
    },
  },
});

export const Default = meta.story({ name: "Alap" });
export const Success = meta.story({
  name: "Siker",
  args: { variant: "success", children: "Ellenőrzött" },
});
export const Warning = meta.story({
  name: "Figyelmet kér",
  args: { variant: "warning", children: "Nyitott" },
});

// The gallery's own example: the state and the handlers live there.
export const Example = meta.story({ name: "Példa", render: () => <BadgeExample /> });
