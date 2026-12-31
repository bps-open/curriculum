/// <reference types="vite/client" />
import readme from "../README.md?raw";

/** The README's own section, so the rules live in one place. */
export const rules = readme
  .split("\n## Piszkozat és közzététel\n")[1]
  .split("\n## ")[0]
  // The last line points here.
  .split("\nKattintható oldalminta")[0]
  .trim();

export const principles = `## Elvek

- **A mentés a szerkesztőké, a közzététel az olvasóké.** A kettő külön látszik,
  és külön történik.
- **Egy közös piszkozat van.** Minden szerkesztő ugyanazt folytatja, nincs
  személyes változat.
- **A közzététel tudatos döntés.** Gépelés, ⌘S vagy oldalváltás soha nem tesz
  közzé. Amíg a piszkozat nincs közzétéve, az olvasók a korábbi közzétett
  változatot látják. Ha még nem volt ilyen, semmit.
- **Az állapot és a közönség külön adat.** Az állapot azt mondja meg, közzé van-e
  téve a tartalom, a közönség azt, hogy kinek: „Belső” vagy „Nyilvános”.
- **Semmi nem vész el.** Hiba és ütközés után is megmarad a szöveg a lapon. Az
  elvetés megerősítést kér, és csak a piszkozatot törli.

## Szabályok és állapotok
`;
