import { useLabels } from "../../src";
export default function Tokens() {
  const en = useLabels().language === "en";
  const colors = [
    ["bg-primary", en ? "Primary action" : "Fő művelet"],
    ["bg-foreground", en ? "Text and selected controls" : "Szöveg, kijelölt vezérlő"],
    ["bg-muted", en ? "Muted background" : "Halk háttér"],
    ["bg-success", en ? "Success icon and border" : "Siker: ikon, keret"],
    ["bg-info", en ? "Information icon and border" : "Tájékoztatás: ikon, keret"],
    ["bg-warning", en ? "Warning icon and border" : "Figyelmet kér: ikon, keret"],
    ["bg-destructive", en ? "Error and deletion" : "Hiba, törlés"],
    ["bg-success-muted", en ? "Success background" : "Siker háttere"],
    ["bg-info-muted", en ? "Information background" : "Tájékoztatás háttere"],
    ["bg-warning-muted", en ? "Warning background" : "Figyelmeztetés háttere"],
    ["bg-destructive-muted", en ? "Error background" : "Hiba háttere"],
  ];
  const sizes = [
    "text-3xl font-extrabold",
    "text-2xl font-semibold",
    "text-xl font-semibold",
    "text-lg font-semibold",
    "text-base",
    "text-sm",
    "text-xs",
  ];

  return (
    <div className="flex flex-col gap-8">
      <ul className="grid gap-4 sm:grid-cols-3">
        {colors.map(([name, role]) => (
          <li key={name} className="text-sm">
            <span className={`mb-2 block h-14 rounded-md border ${name}`} />
            <code>{name}</code>
            <span className="block text-muted-foreground">{role}</span>
          </li>
        ))}
      </ul>
      <ul className="flex flex-col gap-3">
        {sizes.map((size) => (
          <li key={size}>
            <span className={size}>{en ? "Learning is fun" : "Tanulni jó"}</span>{" "}
            <code className="text-xs text-muted-foreground">{size}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}
