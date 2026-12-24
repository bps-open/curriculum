import { Button, Popover, PopoverClose, PopoverContent, PopoverTrigger } from "../../src";

export default function PopoverExample() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline">Megjelenítés</Button>
      </PopoverTrigger>
      <PopoverContent aria-label="Megjelenítés">
        <p className="mb-3">Itt állíthatod be, mi látszik a listában.</p>
        <PopoverClose asChild>
          <Button size="xs">Rendben</Button>
        </PopoverClose>
      </PopoverContent>
    </Popover>
  );
}
