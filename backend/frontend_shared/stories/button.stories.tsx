import { Plus } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import ButtonExample from "../examples/components/button";
import { Button } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Műveletek/Button",
  id: "műveletek-button",
  component: Button,
  parameters: describe("button"),
  args: { children: "Mentés" },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "secondary", "outline", "ghost", "destructive", "link"],
    },
    size: { control: "select", options: ["default", "xs", "sm", "lg", "icon", "icon-xs"] },
  },
});

export const Example = meta.story({ name: "Fő, másodlagos és kis gombok", render: () => <ButtonExample /> });
export const Primary = meta.story({ name: "Fő gomb" });
/** Kevésbé fontos művelet a fő gomb mellett. */
export const Outline = meta.story({
  name: "Keretes",
  args: { variant: "outline", children: "Részletek" },
});
/** Sötétvörös, hogy ne keveredjen a piros fő gombbal. Előtte mindig kérj megerősítést. */
export const Destructive = meta.story({
  name: "Törlés",
  args: { variant: "destructive", children: "Törlés" },
});
/** Írd mellé, mi hiányzik, ha nem egyértelmű. */
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
/** A gomb tiltott, és a felirata mondja ki, mi történik. */
export const Saving = meta.story({ name: "Mentés közben", args: { disabled: true, children: "Mentés…" } });
export const Icon = meta.story({
  name: "Ikongomb",
  args: { size: "icon", "aria-label": "Új elem", children: <Plus aria-hidden /> },
});
/** Alapból egy sorban marad. Szűk helyen így törik több sorba. */
export const LongLabel = meta.story({
  name: "Hosszú felirat",
  args: {
    className: "h-auto min-h-[var(--button-h)] w-full whitespace-normal py-2",
    children: "Jelentkezés a jövő heti szülői fórumra",
  },
  decorators: [(Story) => <div className="max-w-56"><Story /></div>],
});
