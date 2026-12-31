## Elvek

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

## Állapotok és bekötés

A {publish-bar} egy helyen mutatja a mentést és a közzétételt, a morzsamenü
mellett, jobbra. Sorrendben:

1. **A mentés állapota** (`SaveStatus`), mindig: „Mentés…”, „Mentve · 3 perce”,
   „A mentés szünetel”, „Nincs elmentve”. Telefonon az idő elmarad. A „Mentés…”
   legalább 0,6 másodpercig látszik, a „Mentve” csak valódi mentés után.
2. **Sárga címke**, ha az olvasók még nem ezt látják. 1280 képpont alatt nem fér
   el: ott a cím mellé tegyél egyet `className="xl:hidden"` osztállyal.
3. **Visszavonás, újra**, ha az alkalmazás kezeli.
4. **Főgomb és menü.**

A magyarázat ütközésnél és hibánál a sáv alatt jelenik meg, és görgetéskor is
ott marad. A cím mellett `StatusBadge` mutatja, mit látnak az olvasók:
„Közzétéve · Belső”, „Közzétéve · Nyilvános” vagy „Piszkozat”. Az előzmények
(`HistoryList`) az `aside` oszlopba kerülnek.

| `state` | `SaveStatus` | Címke | Főgomb | Menü |
| --- | --- | --- | --- | --- |
| `published` | Mentve · … | nincs | Közzétéve (inaktív) | Közönség módosítása…, Közzététel visszavonása… |
| `saving` | Mentés… | Közzé nem tett módosítások | Közzététel… | mint a `draft` állapotnál |
| `draft` | Mentve · … | Közzé nem tett módosítások | Közzététel… | Előnézet, Piszkozat elvetése…, Közzététel visszavonása… |
| `paused` | A mentés szünetel, alatta magyarázat | Közzé nem tett módosítások | Közzététel… (inaktív) | mint a `draft` állapotnál |
| `failed` | Nincs elmentve, alatta magyarázat | Közzé nem tett módosítások | Közzététel… (inaktív) | mint a `draft` állapotnál |

`hasPublished={false}` mellett a címke szövege „Még nincs közzétéve”. Amíg a
közzétételi állapot töltődik, `undefined` legyen: ilyenkor nincs címke.

Az elvetés és a visszavonás csak `hasPublished` mellett látszik. Amelyik
művelethez nincs kezelő, az kimarad a menüből.

```tsx
const { status, savedAt, dirty, flush, markSaved } = useAutosave({
  value: draft, save: saveDraft, savedAt: item.savedAt, isConflict: (error) => error instanceof ConflictError,
});
<PublishBar
  state={status === "saved" ? (changed ? "draft" : "published") : status}
  savedAt={savedAt}
  hasPublished={published !== null}
  onPublish={async () => { if (await flush()) setPublishOpen(true); }}
/>
```

- Az `AppFrame layout="workspace"` `header` sávjába, a morzsamenü után tegyél egy
  `<PublishBarSlot />` elemet. A `PublishBar` az oldalon bárhol állhat, ide kerül
  át. Telefonon a sáv a menü fölé kerül, a morzsamenü elmarad.
- Slot nélkül a sáv ott tapad felül, ahol az oldalon áll. `layout="app"` esetén
  ezt használd, mert annak a `header` sávja csak 1024 képponttól látszik.
- Egyszerre egy `PublishBar` legyen, azé az elemé, amelyet szerkesztenek. Ha ez
  nem az oldal fő eleme, az `item` nevezi meg.
- A `savedAt` a szerver szerinti utolsó mentés; a hook a saját sikeres mentései
  után frissíti. Ismeretlen időnél csak „Mentve” látszik.
- A `useAutosave` a gépelés után 1,5 másodperccel ment. Egyszerre egy mentés fut,
  a közben érkező módosítást utána menti. Hiba után egyre ritkábban, legfeljebb
  percenként próbálja újra.
- A `value` JSON-ná alakítható legyen. Az első értéke számít mentettnek, ezért a
  hookot a piszkozat betöltése után használd, elemenként külön `key` mellett.
- A `flush()` rögtön ment. `true`, ha minden a szerveren van, `false`, ha nem
  sikerült vagy szünetel. A ⌘S / Ctrl+S ezt hívja, és sosem tesz közzé.
- Ütközésnél a mentés a `markSaved(szerverváltozat)` hívásáig áll. Ha a piszkozat
  marad, felülírja a másikat; ha a másikat töltöd be, a `value` is az legyen.
- Elvetés előtt várd meg a `flush()` végét, utána a közzétett változatot add a
  `value`-nak és a `markSaved`-nek is.
- Oldalelhagyáskor a `dirty` alapján az alkalmazás figyelmeztet. A hook a lap
  bezárásakor nem ment.
