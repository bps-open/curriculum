import preview, { describe } from "../.storybook/preview";
import PopoverExample from "../examples/components/popover";
import { Button, Popover, PopoverContent, PopoverTrigger, Switch } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Felugró felületek/Popover",
  id: "műveletek-popover",
  component: Popover,
  parameters: describe("popover"),
});

export const Example = meta.story({ name: "Lista beállításai", render: () => <PopoverExample /> });
/** Megnyitva: a panel a gomb alatt áll, az oldal tovább látszik. */
export const Open = meta.story({
  name: "Nyitva",
  tags: ["!autodocs"],
  render: () => (
    <div className="min-h-56">
      <Popover defaultOpen>
        <PopoverTrigger asChild>
          <Button variant="outline">Megjelenítés</Button>
        </PopoverTrigger>
        <PopoverContent aria-label="Megjelenítés" align="start">
          <Switch label="Archivált modulok" />
          <Switch label="Csak a saját csapatom" defaultChecked />
        </PopoverContent>
      </Popover>
    </div>
  ),
});
