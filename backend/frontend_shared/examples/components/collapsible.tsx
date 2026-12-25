import { useLabels, Button, Collapsible, CollapsibleContent, CollapsibleTrigger } from "../../src";

export default function CollapsibleExample() {
  const en = useLabels().language === "en";
  return (
    <Collapsible>
      <CollapsibleTrigger asChild>
        <Button variant="ghost">{en ? "Details" : "Részletek"}</Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="p-3">
          {en
            ? "The module has six 45-minute sessions."
            : "A modul hat foglalkozásból áll, mindegyik 45 perces."}
        </p>
      </CollapsibleContent>
    </Collapsible>
  );
}
