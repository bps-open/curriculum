import { useLayoutEffect, useRef, useState } from "react";
import { useDensity, useLabels } from "../../src";

function Shape({ name, use }: { name: string; use: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const density = useDensity();
  const en = useLabels().language === "en";
  const [value, setValue] = useState("");
  // Admin mode has its own shapes.
  useLayoutEffect(() => {
    const { borderTopLeftRadius, boxShadow } = getComputedStyle(box.current!);
    const radius = parseFloat(borderTopLeftRadius);
    if (name.startsWith("shadow")) setValue(boxShadow === "none" ? (en ? "none" : "nincs") : "");
    else if (!name.startsWith("rounded")) setValue("");
    else setValue(radius > 1000 ? "" : `${radius} px`);
  }, [density, name, en]);
  return (
    <li className="min-w-0 text-sm">
      <span ref={box} className={`mb-2 block h-16 bg-background ${name.startsWith("rounded") ? "border border-input" : name.startsWith("border") ? "rounded-lg border" : "rounded-lg"} ${name}`} />
      <code>{name}</code> <span className="text-muted-foreground">{value}</span>
      <span className="block">{use}</span>
    </li>
  );
}

export default function RadiusExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Corners" : "Lekerekítések"}</h3>
        <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Shape name="rounded-sm" use={en ? "Field, table row" : "Mező, táblázatsor"} />
          <Shape name="rounded-control" use={en ? "Button, tab, badge, menu item" : "Gomb, fül, címke, menüpont"} />
          <Shape name="rounded-md" use={en ? "Image, file" : "Kép, fájl"} />
          <Shape name="rounded-lg" use={en ? "Alert, table, menu, toast" : "Figyelmeztetés, táblázat, menü, toast"} />
          <Shape name="rounded-xl" use={en ? "Card, dialog" : "Kártya, párbeszédablak"} />
          <Shape name="rounded-full" use={en ? "Switch, progress" : "Kapcsoló, haladás"} />
        </ul>
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Shadows" : "Árnyékok"}</h3>
        <ul className="grid grid-cols-2 gap-6 sm:grid-cols-3">
          <Shape name="border-border" use={en ? "The usual: a line, no shadow" : "A szokásos: vonal, árnyék nélkül"} />
          <Shape name="shadow-card" use={en ? "What floats above the page: menu, dialog, toast" : "Ami az oldal fölött lebeg: menü, ablak, toast"} />
        </ul>
      </section>
    </div>
  );
}
