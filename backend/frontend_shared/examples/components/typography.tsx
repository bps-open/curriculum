import { useLayoutEffect, useRef, useState } from "react";
import { useDensity, useLabels } from "../../src";

function Sample({ name, use, text }: { name: string; use: string; text: string }) {
  const sample = useRef<HTMLSpanElement>(null);
  const density = useDensity();
  const [value, setValue] = useState("");
  // Admin mode has a smaller scale from 768 px.
  useLayoutEffect(() => {
    const measure = () => {
      const { fontSize, lineHeight, fontWeight } = getComputedStyle(sample.current!);
      setValue(`${parseFloat(fontSize)}/${parseFloat(lineHeight)} px · ${fontWeight}`);
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [density]);
  return (
    <li className="grid items-baseline gap-x-6 gap-y-1 py-3 sm:grid-cols-[minmax(0,1fr)_14rem]">
      <span ref={sample} className={name}>{text}</span>
      <span className="text-sm">
        <code>{name}</code>
        <span className="block text-muted-foreground">{value}</span>
        <span className="block text-muted-foreground">{use}</span>
      </span>
    </li>
  );
}

export default function TypographyExample() {
  const en = useLabels().language === "en";
  const title = en ? "How does a plane fly?" : "Hogyan repül a repülő?";
  const text = en ? "Measure the distance of each throw." : "Mérd meg minden dobás távolságát.";
  return (
    <ul className="divide-y border-y">
      <Sample name="text-3xl font-extrabold" use={en ? "PageHeader: a page’s title" : "PageHeader: oldal címe"} text={title} />
      <Sample name="text-2xl font-semibold" use={en ? "Page: title from 768 px" : "Page: cím 768 px-től"} text={title} />
      <Sample name="text-xl font-semibold" use={en ? "A dialog’s or staff page’s title" : "Ablak vagy munkatársi oldal címe"} text={title} />
      <Sample name="text-lg font-semibold" use={en ? "A card’s title" : "Kártya címe"} text={title} />
      <Sample name="text-base" use={en ? "Text, fields and buttons" : "Szöveg, mező, gomb"} text={text} />
      <Sample name="text-sm font-semibold" use={en ? "A field’s label, a table’s header" : "Mező felirata, táblázat fejléce"} text={en ? "Distance" : "Távolság"} />
      <Sample name="text-sm text-muted-foreground" use={en ? "Help, secondary data" : "Segítség, mellékadat"} text={text} />
      <Sample name="text-xs" use={en ? "Badge, counter" : "Címke, számláló"} text={en ? "3 throws" : "3 dobás"} />
    </ul>
  );
}
