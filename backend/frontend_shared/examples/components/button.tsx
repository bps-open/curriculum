import { Plus } from "lucide-react";
import { useLabels, Button } from "../../src";

export default function ButtonExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Button>{en ? "Save" : "Mentés"}</Button>
        <Button variant="secondary">{en ? "Secondary" : "Másodlagos"}</Button>
        <Button variant="outline">{en ? "Details" : "Részletek"}</Button>
        <Button variant="ghost">{en ? "Cancel" : "Mégse"}</Button>
        <Button variant="destructive">{en ? "Delete" : "Törlés"}</Button>
        <Button variant="link">Link</Button>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button size="xs">{en ? "Small" : "Kicsi"}</Button>
        <Button>{en ? "Default" : "Alap"}</Button>
        <Button size="lg">{en ? "Large" : "Nagy"}</Button>
        <Button size="icon" aria-label={en ? "New item" : "Új elem"}>
          <Plus aria-hidden />
        </Button>
        <Button disabled>{en ? "Disabled" : "Tiltott"}</Button>
        <Button variant="outline" asChild>
          <a href="#/button">{en ? "As a link" : "Linkként"}</a>
        </Button>
      </div>
    </div>
  );
}
