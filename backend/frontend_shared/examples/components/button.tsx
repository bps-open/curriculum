import { Plus } from "lucide-react";
import { Button } from "../../src";

export default function ButtonExample() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button>Mentés</Button>
        <Button variant="secondary">Másodlagos</Button>
        <Button variant="outline">Részletek</Button>
        <Button variant="ghost">Mégse</Button>
        <Button variant="destructive">Törlés</Button>
        <Button variant="link">Link</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="xs">Kicsi</Button>
        <Button>Alap</Button>
        <Button size="lg">Nagy</Button>
        <Button size="icon" aria-label="Új elem">
          <Plus aria-hidden />
        </Button>
        <Button disabled>Tiltott</Button>
        <Button variant="outline" asChild>
          <a href="#/button">Linkként</a>
        </Button>
      </div>
    </div>
  );
}
