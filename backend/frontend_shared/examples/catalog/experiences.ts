import type { CatalogEntry } from "./types.ts";

export const experiences: CatalogEntry[] = [
  {
    id: "today",
    address: "tanulás-mai-teendők",
    title: "Diák",
    framed: true,
    screen: "phone",
    sources: ["card", "badge", "button", "progress", "list", "sheet", "select", "skeleton", "admin-layout"],
    keywords: "mai teendők diák tanulás telefon feladat beadás",
    description: "Mai teendők, mobilos diáknézet. A nyilakkal ugyanazt a feladatot öt állapotban nézheted meg. A listából a szélső esetek is kiválaszthatók. A példa kitalált adatokkal működik.",
    goal: "A diák egy pillantásból tudja, mi a dolga ma, és hol tart benne.",
    next: "Egy kiemelt gomb a mai feladatra: „Elkezdem”, „Folytatom” vagy „Javítom”. Ha minden kész, a képernyő ezt mondja, és nem kér többet.",
    density: "Levegős: telefonon, ujjal használják, kevés elemmel.",
    steps: ["Lépkedj a nyilakkal a Teendőtől a Kész állapotig.", "A Javítandó állapotban nyisd meg a javítást.", "A listából válaszd a Hiba állapotot, és próbáld újra."],
    responsive: ["Telefonra készült, széles képernyőn középen marad egy hasábban."],
    accessibility: ["Az állapotot szó, ikon és szöveg is jelzi, nem csak a kártya színe.", "Az állapotváltás `aria-live` régióban történik."],
    parts: ["card", "badge", "progress", "list", "sheet", "skeleton", "empty-state"],
    related: ["loading-states", "mobile-data"],
  },
];
