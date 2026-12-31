import preview, { describe } from "../.storybook/preview";
import CollapsibleExample from "../examples/components/collapsible";
import { Button, Collapsible, CollapsibleContent, CollapsibleTrigger } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Elrendezés/Collapsible",
  id: "műveletek-collapsible",
  component: Collapsible,
  parameters: describe("collapsible"),
});

export const Example = meta.story({ name: "Modul részletei", render: () => <CollapsibleExample /> });
export const Open = meta.story({
  name: "Alapból nyitva",
  render: () => (
    <Collapsible defaultOpen>
      <CollapsibleTrigger asChild>
        <Button variant="ghost">Részletek</Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="p-3">A modul hat foglalkozásból áll, mindegyik 45 perces.</p>
      </CollapsibleContent>
    </Collapsible>
  ),
});
