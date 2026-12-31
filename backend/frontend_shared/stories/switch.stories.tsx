import preview, { describe } from "../.storybook/preview";
import SwitchExample from "../examples/components/switch";
import { Switch } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Switch",
  id: "űrlap-switch",
  component: Switch,
  parameters: describe("switch"),
  args: { label: "Tömör nézet" },
  argTypes: { label: { control: "text" } },
});

export const Example = meta.story({ name: "Azonnal ható nézetváltás", render: () => <SwitchExample /> });
export const Off = meta.story({ name: "Kikapcsolva" });
export const On = meta.story({ name: "Bekapcsolva", args: { defaultChecked: true } });
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
