import { useLayoutEffect, useRef, useState } from "react";
import { useDensity, useLabels, type Density } from "../../src";

const names = ["--button-h", "--field-h", "--row-h", "--control-size", "--screen-padding"] as const;

/** Reads a size where it applies: inside an element with that density. */
function Sizes({ density }: { density: Density }) {
  const place = useRef<HTMLSpanElement>(null);
  const [values, setValues] = useState<string[]>([]);
  useLayoutEffect(() => {
    const measure = () => {
      const style = getComputedStyle(place.current!);
      setValues(names.map((name) => style.getPropertyValue(name).trim()));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  return names.map((name, index) => (
    <td key={name} className="py-2 pr-4 tabular-nums">
      {index === 0 && <span ref={place} data-density={density} />}
      {values[index]}
    </td>
  ));
}

export default function SpacingExample() {
  const en = useLabels().language === "en";
  const current = useDensity() ?? "comfortable";
  const steps: [className: string, name: string, use: string][] = [
    ["w-1", "1 · 4 px", en ? "Icon and text close together" : "Ikon és szöveg szorosan"],
    ["w-2", "2 · 8 px", en ? "Label and field, two buttons" : "Felirat és mező, két gomb"],
    ["w-3", "3 · 12 px", en ? "Inside a row or menu" : "Sor és menü belseje"],
    ["w-4", "4 · 16 px", en ? "Inside a card, a phone’s edge" : "Kártya belseje, telefon széle"],
    ["w-6", "6 · 24 px", en ? "Between fields and groups" : "Mezők és csoportok között"],
    ["w-8", "8 · 32 px", en ? "Between sections" : "Szakaszok között"],
    ["w-10", "10 · 40 px", en ? "A wide page’s edge" : "Széles oldal széle"],
  ];
  const densities: [Density, string][] = [
    ["comfortable", en ? "Comfortable" : "Levegős"],
    ["compact", en ? "Compact" : "Sűrű"],
    ["admin", "Admin"],
  ];
  const headers = en
    ? ["Button", "Field", "Row", "Checkbox", "Page edge"]
    : ["Gomb", "Mező", "Sor", "Jelölőnégyzet", "Oldal széle"];
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Spacing" : "Térközök"}</h3>
        <ul className="flex flex-col gap-2">
          {steps.map(([width, name, use]) => (
            <li key={name} className="grid grid-cols-[6.5rem_3rem_minmax(0,1fr)] items-center gap-3 text-sm">
              <code>{name}</code>
              <span className={`h-5 bg-foreground ${width}`} />
              <span>{use}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex min-w-0 flex-col gap-3">
        <h3 className="font-semibold">
          {en ? "Sizes on this screen" : "Méretek ezen a képernyőn"}
        </h3>
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={en ? "Sizes" : "Méretek"}>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b">
                <th className="py-2 pr-4">{en ? "Density" : "Sűrűség"}</th>
                {headers.map((header) => (
                  <th key={header} className="py-2 pr-4">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {densities.map(([density, label]) => (
                <tr key={density} className="border-b">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {label}
                    {density === current && <span className="text-muted-foreground"> ({en ? "current" : "most"})</span>}
                  </th>
                  <Sizes density={density} />
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
