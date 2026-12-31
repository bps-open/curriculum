import {
  Check,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Clock,
  Copy,
  Ellipsis,
  Filter,
  Info,
  Plus,
  Search,
  Trash2,
  TriangleAlert,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { useLabels, Button } from "../../src";

export default function IconsExample() {
  const en = useLabels().language === "en";
  const sizes = [
    ["size-3.5", "14 px", en ? "Sorting arrow, attachment" : "Rendezés nyila, csatolmány"],
    ["size-4", "16 px", en ? "The usual: button, menu, field" : "A szokásos: gomb, menü, mező"],
    ["size-5", "20 px", en ? "Closing a dialog, bottom menu" : "Ablak bezárása, alsó menü"],
    ["size-6", "24 px", en ? "Empty image" : "Üres kép helye"],
  ];
  const meanings = [
    [Plus, en ? "New" : "Új"],
    [Search, en ? "Search" : "Keresés"],
    [Filter, en ? "Filters" : "Szűrők"],
    [Ellipsis, en ? "More actions" : "További műveletek"],
    [Trash2, en ? "Delete" : "Törlés"],
    [Undo2, en ? "Undo" : "Visszavonás"],
    [Upload, en ? "Upload" : "Feltöltés"],
    [Copy, en ? "Copy" : "Másolás"],
    [X, en ? "Close, remove" : "Bezárás, eltávolítás"],
    [ChevronDown, en ? "Opens here" : "Helyben nyílik"],
    [ChevronRight, en ? "Goes to a page" : "Oldalra visz"],
    [Check, en ? "Done, chosen" : "Kész, kiválasztva"],
    [Clock, en ? "Waiting, deadline" : "Vár, határidő"],
    [Info, en ? "Information" : "Tájékoztatás"],
    [TriangleAlert, en ? "Warning" : "Figyelmeztetés"],
    [CircleAlert, en ? "Error" : "Hiba"],
  ] as const;
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Sizes" : "Méretek"}</h3>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {sizes.map(([name, size, use]) => (
            <li key={name} className="flex flex-col gap-1 text-sm">
              <Search aria-hidden className={`mb-1 ${name}`} />
              <span>
                <code>{name}</code> <span className="text-muted-foreground">{size}</span>
              </span>
              <span>{use}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "One meaning, one icon" : "Egy jelentés, egy ikon"}</h3>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4">
          {meanings.map(([Icon, meaning]) => (
            <li key={meaning} className="flex items-center gap-2 text-sm">
              <Icon aria-hidden className="size-4 shrink-0" />
              {meaning}
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "With and without text" : "Szöveggel és anélkül"}</h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline">
            <Upload aria-hidden /> {en ? "Upload" : "Feltöltés"}
          </Button>
          <Button variant="outline" size="icon" aria-label={en ? "More actions" : "További műveletek"}>
            <Ellipsis aria-hidden />
          </Button>
        </div>
      </section>
    </div>
  );
}
