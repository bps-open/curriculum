import { BookOpen, House, MessageCircle } from "lucide-react";
import preview, { describe } from "../.storybook/preview";
import NavigationExample from "../examples/components/navigation";
import { NavigationItem } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Navigáció és keresés/NavigationItem",
  id: "navigáció-és-oldal-navigationitem",
  component: NavigationItem,
  parameters: describe("navigation"),
});

export const Example = meta.story({ name: "Oldalsáv menüpontjai", render: () => <NavigationExample /> });
/** Alsó menü telefonon: az ikon alatt áll a felirat. */
export const Mobile = meta.story({
  name: "Alsó menü telefonon",
  render: () => (
    <nav aria-label="Alsó menü" className="flex max-w-80 justify-around border-t">
      <NavigationItem mobile active>
        <House aria-hidden className="size-5" /> Ma
      </NavigationItem>
      <NavigationItem mobile>
        <BookOpen aria-hidden className="size-5" /> Modulok
      </NavigationItem>
      <NavigationItem mobile>
        <MessageCircle aria-hidden className="size-5" /> Üzenetek
      </NavigationItem>
    </nav>
  ),
});
