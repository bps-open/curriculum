import preview, { describe } from "../.storybook/preview";
import BadgeExample from "../examples/components/badge";
import { Badge } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatmegjelenítés/Badge",
  id: "visszajelzés-badge",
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

export const Example = meta.story({ name: "Besorolások", render: () => <BadgeExample /> });
export const Default = meta.story({ name: "Alap" });
export const Success = meta.story({
  name: "Siker",
  args: { variant: "success", children: "Ellenőrzött" },
});
export const Warning = meta.story({
  name: "Figyelmet kér",
  args: { variant: "warning", children: "Nyitott" },
});
/** Admin módban a háttér halvány, a jelentést kis jel is segíti. */
export const Admin = meta.story({
  name: "Admin módban",
  render: () => (
    <div data-density="admin" className="flex flex-wrap gap-3">
      <Badge>Tervezet</Badge>
      <Badge variant="success">Ellenőrzött</Badge>
      <Badge variant="warning">Nyitott</Badge>
    </div>
  ),
});
