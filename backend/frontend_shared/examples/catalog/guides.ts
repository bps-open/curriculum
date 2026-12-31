import type { Comparison, Guide } from "./types.ts";

/**
 * Which component to choose. Storybook and the Markdown files both show these;
 * a component's own page adds the details (use and avoid).
 */
export const savingChoice: Comparison = {
  title: "Kézi mentés vagy piszkozat?",
  problem: "Érvényes legyen rögtön, amit a felhasználó ment, vagy csak akkor, amikor közzéteszi?",
  options: [
    {
      id: "save-bar",
      when: "Rövid űrlap, egy ember szerkeszti, és a mentés rögtön érvényes. {admin-form-page} alján áll.",
      example: "Nyílt nap időpontja, iskola adatai, beállítások.",
      tradeoff: "Ami nincs elmentve, oldalelhagyáskor elveszhet: figyelmeztetni kell.",
    },
    {
      id: "publish-bar",
      when: "Hosszan szerkesztett tartalom, amelyet mások olvasnak. {editor-workspace} fejlécében vagy űrlapoldal tetején áll.",
      example: "Modul, cikk, tanterv.",
      tradeoff: "A szervernek a piszkozatot és a közzétett változatot külön kell tárolnia, és az ütközést is kezelni kell.",
    },
  ],
};

export const guides = {
  actions: {
    id: "choose-actions",
    title: "Műveletek: melyiket válasszam?",
    description: "Egy képernyőn egy piros fő gomb van. A többi művelet halkabb, vagy menübe kerül.",
    comparisons: [
      {
        title: "Button, SplitButton vagy DropdownMenu",
        problem: "Hány művelet van, és milyen gyakran kell mindegyik?",
        options: [
          { id: "button", when: "Egy vagy két gyakori művelet.", example: "„Mentés” és „Mégse” egy űrlap alján.", tradeoff: "Kettőnél több egymás mellett már verseng a figyelemért." },
          { id: "split-button", when: "Egy gyakori művelet és néhány ritkább változata.", example: "„Küldés”, mellette „Küldés később…”.", tradeoff: "A nyíl mögötti lehetőséget kevesen veszik észre." },
          { id: "dropdown-menu", when: "Három vagy több ritkán kellő művelet ugyanarra az elemre.", example: "Átnevezés, áthelyezés és törlés egy táblázat sorában.", tradeoff: "Eggyel több kattintás, és a lehetőségek nem látszanak." },
        ],
      },
    ],
  },
  inputs: {
    id: "choose-inputs",
    title: "Adatbevitel: melyiket válasszam?",
    description: "Minden mező {field} elembe kerül: ez adja a feliratot, a segítséget és a hibát.",
    comparisons: [
      {
        title: "Checkbox vagy Switch",
        problem: "Mikor lép érvénybe: a Mentés gombbal vagy azonnal?",
        options: [
          { id: "checkbox", when: "Az űrlappal együtt mentik, vagy több lehetőség is jelölhető.", example: "„Elfogadom az adatkezelési tájékoztatót”.", tradeoff: "Mentés nélkül elveszik." },
          { id: "switch", when: "Egyetlen beállítás, amelynek a hatása rögtön látszik.", example: "„Tömör nézet” egy lista fölött.", tradeoff: "Nem lehet mégsézni, és a sikertelen mentést külön kell jelezni." },
        ],
      },
      {
        title: "RadioGroup, Select vagy SearchSelect",
        problem: "Hány lehetőségből választanak egyet, és ismerik-e őket?",
        options: [
          { id: "radio-group", when: "2–4 lehetőség, amelyeket érdemes egyszerre látni.", example: "Részvétel: személyesen vagy online.", tradeoff: "Sok helyet foglal." },
          { id: "select", when: "2–7 rövid, ismert lehetőség.", example: "Évfolyam.", tradeoff: "Nem kereshető, a hosszú név vége levágódik." },
          { id: "search-select", when: "Hétnél több vagy bővülő lista, vagy több elem választása.", example: "Iskola, tanár, modul.", tradeoff: "Gépelni kell, és a lista betöltését is jelezni." },
        ],
      },
      {
        title: "Input, Textarea, RichTextEditor vagy MarkdownEditor",
        problem: "Mennyi szöveg lesz, és kell-e formázni?",
        options: [
          { id: "input", when: "Egy sor.", example: "Név, e-mail-cím, cím.", tradeoff: "A hosszú érték vége nem látszik." },
          { id: "textarea", when: "Néhány mondat, formázás nélkül.", example: "Megjegyzés, indoklás.", tradeoff: "Nincs lista, kiemelés vagy hivatkozás." },
          { id: "rich-text-editor", when: "Formázott szöveg, amelyet HTML-ként tárolnak.", example: "Esemény leírása a szülőknek.", tradeoff: "Nagyobb kód, és a szerveren meg kell tisztítani a HTML-t." },
          { id: "markdown-editor", when: "Tananyag, amely más elemekre hivatkozik.", example: "Modul leírása eszközökkel és célokkal.", tradeoff: "Az elemek keresését és feloldását az alkalmazás adja." },
        ],
      },
    ],
  },
  editors: {
    id: "choose-editors",
    title: "Szerkesztők és média: melyiket válasszam?",
    description: "Előbb az a kérdés, hogy szöveget, listát, képet vagy fájlt szerkesztenek.",
    comparisons: [
      {
        title: "RichTextEditor vagy MarkdownEditor",
        problem: "Hivatkozik-e a szöveg a kurikulum más elemeire?",
        options: [
          { id: "rich-text-editor", when: "Önálló szöveg, HTML-ként tárolva.", example: "Hírlevél, esemény leírása.", tradeoff: "Nem ismeri a modulokat és eszközöket." },
          { id: "markdown-editor", when: "Elemhivatkozás kell, Markdownként tárolva.", example: "Foglalkozás menete.", tradeoff: "Kevesebb formázás." },
        ],
      },
      {
        title: "ImageUpload, ImageFocusPicker vagy FileListField",
        problem: "Mi történik a fájllal: megjelenik képként, vagy letöltik?",
        options: [
          { id: "image-upload", when: "Egy kép, amely az oldalon megjelenik.", example: "Esemény borítóképe.", tradeoff: "Alternatív szöveget is kér." },
          { id: "image-focus-picker", when: "A kép már megvan, csak a vágását állítják.", example: "Meglévő borító mobilos kivágása.", tradeoff: "Feltölteni nem tud." },
          { id: "file-list-field", when: "Egy vagy több csatolmány, az űrlappal együtt elküldve.", example: "Igazolás egy kérelemhez.", tradeoff: "Nem mutat haladást. Nagy fájlokhoz lásd: {file-upload}." },
        ],
      },
    ],
  },
  data: {
    id: "choose-data",
    title: "Adatmegjelenítés: melyiket válasszam?",
    description: "Az dönt, hogy mit csinálnak az adattal: összevetik, végigfutják, vagy egyetlen elemet olvasnak.",
    comparisons: [
      {
        title: "Table, DataTable, DataGrid, List vagy Card",
        problem: "Több elem: hány adatot kell soronként összevetni?",
        options: [
          { id: "table", when: "Kevés sor, amelynek az oszlopait összevetik.", example: "Alkalmak száma területenként és hetente.", tradeoff: "Nincs rendezés és lapozás. Telefonon oldalra görög." },
          { id: "data-table", when: "Hosszú munkatársi lista: rendezés, lapozás, betöltési és üres állapot kell.", example: "Jelentkezők, modulok, számlák.", tradeoff: "A telefonos kártya tartalmát külön meg kell adni." },
          { id: "data-grid", when: "Összegek csoportokkal és részösszegekkel, vagy cellánkénti szerkesztés.", example: "Költségvetés, költségek területenként.", tradeoff: "Nincs lapozás és telefonos kártyanézet. 500 sor fölött lassul." },
          { id: "list", when: "Soronként egy cím és egy-két adat, főleg telefonon.", example: "A diák mai feladatai.", tradeoff: "Oszlopok nélkül nehéz összevetni a sorokat." },
          { id: "card", when: "Egy kiemelt, önálló dolog, saját művelettel.", example: "A következő teendő a nyitóoldalon.", tradeoff: "Sok kártya egymás mellett lassan olvasható." },
        ],
      },
      {
        title: "DescriptionList vagy HistoryList",
        problem: "Egy elem: a mostani adatai vagy a története kell?",
        options: [
          { id: "description-list", when: "Név és érték párok egy elemről.", example: "Évfolyam, felelős, határidő egy modul oldalán.", tradeoff: "Csak olvasható. Szerkesztéshez {admin-form-page}." },
          { id: "history-list", when: "Ki mit csinált és mikor, a legfrissebb elöl.", example: "Közzététel, címmódosítás, jóváhagyás indoklással.", tradeoff: "Hosszú előzménynél az alkalmazás rövidíti." },
        ],
      },
      {
        title: "Badge vagy StatusBadge",
        problem: "Besorolás vagy egy folyamat állapota?",
        options: [
          { id: "badge", when: "Besorolás, amely magától nem változik.", example: "„9. évfolyam”, „Választható”.", tradeoff: "Nincs ikonja, színnel ne jelezzen állapotot." },
          { id: "status-badge", when: "Állapot, amely továbblép, és teendőt jelenthet.", example: "„Válaszra vár”, „Elfogadva”, „Lejárt”.", tradeoff: "Ugyanaz az állapot mindenhol ugyanazt a színt és szót kapja." },
        ],
      },
    ],
  },
  navigation: {
    id: "choose-navigation",
    title: "Navigáció és keresés: melyiket válasszam?",
    description: "Az dönt, hogy oldalon belül, oldalak között vagy egy tartalom mélyén kell mozogni.",
    comparisons: [
      {
        title: "Tabs, NavigationItem, NavigationTree",
        problem: "Hová visz a kattintás?",
        options: [
          { id: "tabs", when: "Ugyanannak az elemnek 2–5 nézete.", example: "Egy modul adatai, programja és eszközei.", tradeoff: "Egyszerre csak egy nézet látszik. Ha össze kell vetni őket, tedd egymás alá." },
          { id: "navigation", when: "Az alkalmazás fő részei.", example: "Oldalsáv, telefonon alsó menü.", tradeoff: "Telefonon legfeljebb öt elem fér el." },
          { id: "navigation-tree", when: "Több szintű tartalom, amelyben a hely is számít.", example: "Tanterv, terület, modul.", tradeoff: "Telefonon sok helyet foglal." },
        ],
      },
      {
        title: "CommandSearch vagy FilterBar",
        problem: "Ugrani akarnak valahová, vagy egy listát szűkíteni?",
        options: [
          { id: "command-search", when: "Bárhonnan egy ismert oldalra.", example: "⌘K, majd a modul neve.", tradeoff: "Csak az használja, aki tudja, mit keres." },
          { id: "filter-bar", when: "A látható lista szűkítése.", example: "Kilencedikes, még nem közzétett modulok.", tradeoff: "Az aktív szűrőket mindig mutatni kell." },
        ],
      },
    ],
  },
  feedback: {
    id: "choose-feedback",
    title: "Visszajelzés: melyiket válasszam?",
    description: "Két kérdés dönt: meddig kell látszania, és vár-e valamit a felhasználótól.",
    comparisons: [
      {
        title: "Alert vagy Toast",
        problem: "Baj, ha a felhasználó nem veszi észre?",
        options: [
          { id: "alert", when: "Maradó üzenet: ott áll, amíg az ok fennáll.", example: "Sikertelen mentés, közeledő határidő.", tradeoff: "Helyet foglal. Három egymás alatt már olvasatlan marad." },
          { id: "toast", when: "Átmeneti nyugta egy sikeres művelet után.", example: "„Töröltük: Test Mozgás”.", tradeoff: "Magától eltűnik, ezért teendő nem kerülhet bele." },
        ],
      },
      {
        title: "Üzenet, állapot, címke vagy megerősítés",
        problem: "Miről szól: az oldalról, egy elemről vagy egy döntésről?",
        options: [
          { id: "status-badge", when: "Egy elem állapota egy folyamatban.", example: "„Válaszra vár” egy jelentkező sorában.", tradeoff: "Egy-két szó fér bele, magyarázat nem." },
          { id: "badge", when: "Egy elem besorolása.", example: "„Választható” egy modulnál.", tradeoff: "Nem sürget és nem jelez hibát." },
          { id: "empty-state", when: "Nincs mit mutatni, és van következő lépés.", example: "„Még nincs modul. Hozd létre az elsőt.”", tradeoff: "Hibánál mondd ki, hogy hiba, ne azt, hogy üres." },
          { id: "action-dialog", when: "Döntés kell, mielőtt valami megtörténik.", example: "„Törlöd a modult?”", tradeoff: "Megállítja a munkát, ezért ritkán használd." },
        ],
      },
      {
        title: "Skeleton vagy Progress",
        problem: "Tudjuk, mennyi van hátra?",
        options: [
          { id: "skeleton", when: "Nem tudjuk, de az elrendezés ismert.", example: "Lista vagy oldal első betöltése.", tradeoff: "Néhány másodpercig jó. Hosszabb várakozásnál írd ki, mi történik." },
          { id: "progress", when: "Mérhető: százalék vagy darab.", example: "Fájlfeltöltés, 5-ből 3 cél kész.", tradeoff: "Kitalált százalékot ne mutass." },
        ],
      },
    ],
  },
  overlays: {
    id: "choose-overlays",
    title: "Felugró felületek: melyiket válasszam?",
    description: "Az első kérdés: kell-e egyáltalán ablak? Ami az oldalon is elfér, maradjon ott.",
    comparisons: [
      {
        title: "ActionDialog, Sheet vagy Popover",
        problem: "Mennyire szakítsa meg a munkát?",
        options: [
          { id: "action-dialog", when: "Egy művelet megerősítése, legfeljebb egy-két mezővel.", example: "Törlés indoklással, közzététel.", tradeoff: "A felépítése kötött: cím, leírás, két gomb." },
          { id: "sheet", when: "Rövid, különálló feladat vagy részlet, szabad tartalommal.", example: "Új megjegyzés, részletes szűrő.", tradeoff: "Eltakarja az oldalt. Hosszú űrlapnak saját oldal kell." },
          { id: "popover", when: "Néhány beállítás vagy magyarázat, közben az oldal látszik.", example: "Lista megjelenítésének beállítása.", tradeoff: "Kattintásra bezárul, ezért mentendő űrlap ne kerüljön bele." },
        ],
      },
      {
        title: "DropdownMenu vagy Collapsible",
        problem: "Műveletet vagy tartalmat rejtesz el?",
        options: [
          { id: "dropdown-menu", when: "Műveletek listája.", example: "Átnevezés, áthelyezés, törlés.", tradeoff: "Mező és magyarázat nem fér bele." },
          { id: "collapsible", when: "Kiegészítő tartalom, helyben kinyitva.", example: "Modul részletei a lista alatt.", tradeoff: "Kinyitva lejjebb tolja az oldalt." },
        ],
      },
    ],
  },
  layout: {
    id: "choose-layout",
    title: "Elrendezés: melyiket válasszam?",
    description: "Egész oldalhoz előbb nézd meg a sablonokat: {admin-list}, {detail-page}, {admin-form-page}, {editor-workspace}.",
    comparisons: [
      {
        title: "Page, PageHeader vagy AdminPageHeader",
        problem: "Kinek szól az oldal, és van-e már kerete?",
        options: [
          { id: "page", when: "Teljes oldal egységes címmel, keresővel és munkalistákkal.", example: "Áttekintő oldal vagy munkalista.", tradeoff: "A sorrend kötött, egyedi elrendezéshez nem való." },
          { id: "page-header", when: "Egyszerű cím egy diáknak vagy szülőnek szóló oldalon.", example: "„Jó reggelt!” a nyitóoldalon.", tradeoff: "Nincs helye állapotnak és darabszámnak." },
          { id: "admin-page-header", when: "Munkatársi oldal címe állapottal és műveletekkel.", example: "„Test Érzelmek”, Közzétéve, Szerkesztés gomb.", tradeoff: "Sűrű, diákoknak szánt oldalra túl tömör." },
        ],
      },
      {
        title: "AdminSection, Card vagy Separator",
        problem: "Mennyire kell elválasztani a tartalom részeit?",
        options: [
          { id: "separator", when: "Két rokon rész cím nélkül.", example: "Szűrők és lista között.", tradeoff: "Nem mondja meg, mi következik." },
          { id: "admin-section", when: "Címmel ellátott rész egy részletoldalon.", example: "Adatok, Csatolmányok, Előzmények.", tradeoff: "Keret nélkül csak a cím tagol." },
          { id: "card", when: "Egyetlen dolog, amelyet ki kell emelni.", example: "Visszajelzés a beadott feladatra.", tradeoff: "Ha minden kártya, semmi sincs kiemelve." },
        ],
      },
    ],
  },
} satisfies Record<string, Guide>;
