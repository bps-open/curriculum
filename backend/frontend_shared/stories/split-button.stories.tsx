import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import SplitButtonExample from "../examples/components/split-button";
import { DropdownMenuItem, SplitButton } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Műveletek/SplitButton",
  id: "műveletek-splitbutton",
  component: SplitButton,
  parameters: describe("split-button"),
  args: {
    children: "Küldés",
    onClick: fn(),
    menu: <DropdownMenuItem>Küldés később…</DropdownMenuItem>,
  },
  argTypes: { menu: { control: false } },
});

export const Example = meta.story({ name: "Küldés és rokon műveletei", render: () => <SplitButtonExample /> });
/** A fő művelet most nem végezhető el, a menü igen. */
export const Disabled = meta.story({
  name: "Tiltott fő művelet",
  args: { disabled: true, children: "Elküldve" },
});
export const Outline = meta.story({ name: "Keretes", args: { variant: "outline" } });
