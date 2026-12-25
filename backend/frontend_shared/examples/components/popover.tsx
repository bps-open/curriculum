import {
  useLabels,
  Button,
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverTrigger,
} from "../../src";

export default function PopoverExample() {
  const en = useLabels().language === "en";
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">{en ? "Display" : "Megjelenítés"}</Button>
      </PopoverTrigger>
      <PopoverContent aria-label={en ? "Display" : "Megjelenítés"}>
        <p className="mb-3">
          {en ? "Choose what to show in the list." : "Itt állíthatod be, mi látszik a listában."}
        </p>
        <PopoverClose asChild>
          <Button size="xs">{en ? "OK" : "Rendben"}</Button>
        </PopoverClose>
      </PopoverContent>
    </Popover>
  );
}
