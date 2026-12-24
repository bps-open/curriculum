import { Button, Collapsible, CollapsibleContent, CollapsibleTrigger } from "../../src";

export default function CollapsibleExample() {
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button variant="ghost">Részletek</Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="p-3">A modul hat foglalkozásból áll, mindegyik 45 perces.</p>
      </CollapsibleContent>
    </Collapsible>
  );
}
