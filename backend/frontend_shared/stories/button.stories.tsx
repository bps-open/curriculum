import { Plus } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import { Button } from "../src";

const meta = preview.meta({
  title: "Műveletek/Button",
  component: Button,
  parameters: describe("button"),
  args: { children: "Mentés" },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "secondary", "outline", "ghost", "destructive", "link"],
    },
    size: { control: "select", options: ["default", "xs", "sm", "lg", "icon"] },
  },
});

export const Primary = meta.story({ name: "Fő gomb" });
export const Outline = meta.story({
  name: "Keretes",
  args: { variant: "outline", children: "Részletek" },
});
export const Destructive = meta.story({
  name: "Törlés",
  args: { variant: "destructive", children: "Törlés" },
});
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
export const Icon = meta.story({
  name: "Ikongomb",
  args: { size: "icon", "aria-label": "Új elem", children: <Plus aria-hidden /> },
});
