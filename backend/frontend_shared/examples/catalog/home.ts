import type { CatalogEntry } from "./types.ts";

export const developers: CatalogEntry[] = [
  {
    id: "labels",
    address: "alapok-labelsprovider",
    title: "LabelsProvider",
    keywords: "nyelv fordítás angol magyar felirat",
    description: "A beépített feliratok és dátumok alapértelmezésben magyarul jelennek meg. Az angol változathoz állítsd a language értékét en-re. A tartalom fordítását az alkalmazás adja.",
    use: ["Angolul is használható alkalmazás gyökerében, a felhasználó nyelvével.", "Egy angol nyelvű rész köré egy magyar oldalon, `lang=\"en\"` elemmel együtt."],
    avoid: ["Csak magyar alkalmazás: nem kell, a magyar az alapérték.", "Egyetlen gomb átnevezése: a komponens saját propja, például a {save-bar} `saveLabel` értéke."],
    accessibility: ["A `lang` attribútumot az alkalmazás állítja be, a képernyőolvasó ebből választ kiejtést."],
    mistakes: ["Az alkalmazás saját szövegei magyarul maradnak. A LabelsProvider csak a könyvtár feliratait fordítja."],
    related: ["density", "date-time-field"],
  },
];
