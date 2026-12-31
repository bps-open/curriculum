import type { CatalogEntry } from "./types.ts";

export const foundations: CatalogEntry[] = [
  {
    id: "tokens",
    address: "alapok-színek-és-tipográfia",
    title: "Színek és tipográfia",
    sources: [],
    description: "Szerep szerint elnevezett színek és a betűskála. Nyers színkód helyett mindig a szerep osztályát használd, például `bg-primary` vagy `text-muted-foreground`.",
    related: ["density"],
  },
  {
    id: "density",
    address: "alapok-sűrűség",
    title: "Sűrűség",
    sources: ["density", "list", "field", "input", "button", "radio-group"],
    description: "A sűrű nézetben több sor fér el. Az admin mód 768 px-től a mezőket és gombokat is kisebbre veszi. Az alkalmazás a módot az AppFrame `density` beállításával adja meg.",
    related: ["app-frame", "list", "data-table"],
  },
];
