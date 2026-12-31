import { useLayoutEffect, useRef, useState } from "react";
import { useLabels } from "../../src";

const channels = (color: string) => (color.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
const hex = (color: string) =>
  `#${channels(color).map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
/** WCAG relative luminance. */
const luminance = (color: string) => {
  const [r, g, b] = channels(color).map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
};

/** The value the stylesheet gives now, not a copy of it. */
function Swatch({ name, role }: { name: string; role: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const [value, setValue] = useState("");
  useLayoutEffect(() => setValue(hex(getComputedStyle(box.current!).backgroundColor)), []);
  return (
    <li className="min-w-0 text-sm">
      <span ref={box} className={`mb-2 block h-14 rounded-md border ${name}`} />
      <code>{name}</code> <span className="text-muted-foreground">{value}</span>
      <span className="block">{role}</span>
    </li>
  );
}

function Pair({ name, use, language }: { name: string; use: string; language: string }) {
  const sample = useRef<HTMLSpanElement>(null);
  const [ratio, setRatio] = useState(0);
  useLayoutEffect(() => {
    const { color, backgroundColor } = getComputedStyle(sample.current!);
    setRatio(contrast(color, backgroundColor));
  }, []);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
      <span ref={sample} className={`rounded-md border px-3 py-1.5 text-sm font-semibold ${name}`}>
        {use}
      </span>
      <code className="min-w-0 flex-1 text-sm text-muted-foreground">{name}</code>
      <span className="text-sm tabular-nums">
        {ratio.toLocaleString(language, { maximumFractionDigits: 1 })}:1
      </span>
    </li>
  );
}

export default function ColorsExample() {
  const { language } = useLabels();
  const en = language === "en";
  const groups: [string, [name: string, role: string][]][] = [
    [
      en ? "Actions" : "Műveletek",
      [
        ["bg-primary", en ? "The one main action" : "Az egyetlen fő művelet"],
        ["bg-secondary", en ? "Quieter action" : "Halkabb művelet"],
        ["bg-destructive", en ? "Deletion, error" : "Törlés, hiba"],
      ],
    ],
    [
      en ? "Surfaces and lines" : "Felületek és vonalak",
      [
        ["bg-background", en ? "Page" : "Oldal"],
        ["bg-muted", en ? "Muted surface, chosen row" : "Halk felület, kijelölt sor"],
        ["bg-border", en ? "Dividing line" : "Elválasztó vonal"],
        ["bg-input", en ? "A field’s frame" : "Mező kerete"],
      ],
    ],
    [
      en ? "States: icon and frame" : "Állapotok: ikon és keret",
      [
        ["bg-success", en ? "Success" : "Siker"],
        ["bg-info", en ? "Information" : "Tájékoztatás"],
        ["bg-warning", en ? "Needs attention" : "Figyelmet kér"],
      ],
    ],
    [
      en ? "States: background" : "Állapotok: háttér",
      [
        ["bg-success-muted", en ? "Success" : "Siker"],
        ["bg-info-muted", en ? "Information" : "Tájékoztatás"],
        ["bg-warning-muted", en ? "Needs attention" : "Figyelmet kér"],
        ["bg-destructive-muted", en ? "Error" : "Hiba"],
      ],
    ],
  ];
  const pairs: [string, string][] = [
    ["bg-background text-foreground", en ? "Text" : "Szöveg"],
    ["bg-background text-muted-foreground", en ? "Secondary text" : "Mellékszöveg"],
    ["bg-muted text-muted-foreground", en ? "On a muted surface" : "Halk felületen"],
    ["bg-background text-link", en ? "Link" : "Hivatkozás"],
    ["bg-primary text-primary-foreground", en ? "Main action" : "Fő gomb"],
    ["bg-destructive text-destructive-foreground", en ? "Delete" : "Törlés"],
    ["bg-warning-muted text-foreground", en ? "Warning" : "Figyelmeztetés"],
    ["bg-success-muted text-foreground", en ? "Success" : "Siker"],
  ];
  return (
    <div className="flex flex-col gap-8">
      {groups.map(([title, colors]) => (
        <section key={title} className="flex flex-col gap-3">
          <h3 className="font-semibold">{title}</h3>
          <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {colors.map(([name, role]) => (
              <Swatch key={name} name={name} role={role} />
            ))}
          </ul>
        </section>
      ))}
      <section className="flex flex-col gap-3">
        <h3 className="font-semibold">{en ? "Text on background, measured contrast" : "Szöveg és háttér, mért kontraszttal"}</h3>
        <ul className="divide-y border-y">
          {pairs.map(([name, use]) => (
            <Pair key={name} name={name} use={use} language={language} />
          ))}
        </ul>
      </section>
    </div>
  );
}
