const colors = [
  ["bg-primary", "Fő művelet"],
  ["bg-foreground", "Szöveg, kijelölt vezérlő"],
  ["bg-muted", "Halk háttér"],
  ["bg-success", "Siker: ikon, keret"],
  ["bg-info", "Tájékoztatás: ikon, keret"],
  ["bg-warning", "Figyelmet kér: ikon, keret"],
  ["bg-destructive", "Hiba, törlés"],
  ["bg-success-muted", "Siker háttere"],
  ["bg-info-muted", "Tájékoztatás háttere"],
  ["bg-warning-muted", "Figyelmeztetés háttere"],
  ["bg-destructive-muted", "Hiba háttere"],
];
const sizes = ["text-3xl font-extrabold", "text-2xl font-semibold", "text-xl font-semibold", "text-lg font-semibold", "text-base", "text-sm", "text-xs"];

export default function Tokens() {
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
            <span className={size}>Tanulni jó</span>{" "}
            <code className="text-xs text-muted-foreground">{size}</code>
          </li>
        ))}
      </ul>
    </div>
  );
}
