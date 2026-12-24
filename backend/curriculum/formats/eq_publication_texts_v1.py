"""Original EQ publication copy, retained as the initial database and offline-export seed."""

# Keep these initial values stable for migration 0030. New publication copy belongs in the database.
GROUPS = {
    "Bevezető": [
        (
            "intro_markdown",
            "Bevezető",
            "## Együtt tanuljuk az érzelmek nyelvét.\n\n"
            "Az első érzelemszavaktól a tudatos önszabályozásig és konfliktuskezelésig: "
            "lehetséges tanulási utak, egymáshoz kapcsolódó foglalkozásokkal.\n\n"
            "A Budapest School EQ-programjának modulvázai iránymutatók. A pedagógus a saját "
            "csoportjához, annak tapasztalataihoz és aktuális helyzeteihez alakíthatja őket. A "
            "sorrend a rögzített tanulási ívet követi; a visszatérés és az ismétlés a tanulás "
            "része.\n\n"
            "### Mit találsz a kiadványban?\n\n"
            "Évfolyamos tanulási íveket, modulcélokat, foglalkozásvázakat és - ahol a forrás "
            "tartalmazza - narratív kereteket, értékelési feladatokat és szempontokat. A "
            "modulvázak a rögzített program sorrendjében jelennek meg.\n\n"
            "> **Ezek modulvázak.** A foglalkozások kidolgozottsága eltérő. A kiadvány a "
            "közzétett foglalkozásvázakat tartalmazza a rögzített sorrendben.\n\n"
            "### Szakmai alapok és források\n\n"
            "A curriculum a RULER-megközelítésre épít (Marc Brackett, Yale Center for Emotional "
            "Intelligence): az érzelmek felismerésére, megértésére, megnevezésére, kifejezésére "
            "és szabályozására. A modulvázak tanári háttértudást és sajátélményt feltételeznek.\n\n"
            "Ez a kiadvány a curriculum nyilvános tartalmaiból készül. Belső mellékleteket, "
            "hozzáférési kódokat és szerkesztői személyes adatokat nem közöl. A külső "
            "kézikönyveket és mellékleteket nem tartalmazza; ez nem a Yale eredeti "
            "RULER-kézikönyve.",
        ),
    ],
    "Borító": [
        ("cover_title", "Borító főcíme", "Érzelmi\nnevelés"),
        ("cover_subtitle", "Borító alcíme", "Tanulási ívek és modulvázak\npedagógusoknak"),
        ("edition_status", "Kiadás megnevezése", "Szakmai munkaváltozat"),
    ],
    "Sablon és PDF-adatok": [
        ("intro_eyebrow", "Bevezető felvezető címkéje", "Útmutató az olvasáshoz"),
        ("brand", "Szerző / szervezet", "Budapest School"),
        ("cover_acronym", "Borító rövid címe", "EQ"),
        ("document_title", "PDF dokumentumcíme", "Érzelmi nevelés - Tanulási ívek és modulvázak"),
        (
            "document_description",
            "PDF dokumentumleírása",
            "Az érzelmi nevelés nyilvános tanulási ívei és modulvázai pedagógusoknak.",
        ),
        ("running_header", "Oldalfejléc", "BUDAPEST SCHOOL / EQ-TANULÁS"),
        ("running_footer", "Oldallábléc címe", "Érzelmi nevelés"),
    ],
    "Tartalom és modulok": [
        ("toc_eyebrow", "Tartalomjegyzék felvezetője", "Tartalom"),
        ("toc_title", "Tartalomjegyzék címe", "A tanulási ív"),
        ("module_count_label", "Modulok darabszámának felirata", "modulváz"),
        ("lesson_count_label", "Foglalkozások darabszámának felirata", "foglalkozásváz"),
        ("year_label", "Évfolyam megnevezése", "évfolyam"),
        ("unassigned_year_label", "Évfolyam nélküli modulok címe", "Évfolyam nélkül"),
        ("programme_fallback", "Név nélküli modulcsoport címe", "Modulvázak"),
        ("trimester_label", "Trimeszter megnevezése", "trimeszter"),
        ("semester_label", "Félév megnevezése", "félév"),
        ("outcomes_heading", "Tanulási célok címe", "Mit tanulnak a gyerekek?"),
        ("narrative_heading", "Modulkeret címe", "A modul kerete"),
        ("lessons_heading", "Foglalkozások címe", "Foglalkozásvázak"),
        ("draft_badge", "Piszkozatjelzés", "piszkozat"),
        ("optional_badge", "Választható foglalkozás jelzése", "választható"),
        ("focus_label", "Foglalkozás fókuszának felirata", "Fókusz"),
        ("activity_label", "Tanulási helyzet címe", "Tanulási helyzet, tevékenység"),
        ("assessments_heading", "Értékelési feladatok címe", "Értékeléshez javasolt feladatok"),
        ("criteria_heading", "Értékelési szempontok címe", "Értékelési szempontok"),
    ],
    "Forrásjelölés és hivatkozások": [
        ("website_label", "EQ-weboldal megjelenő felirata", "eqtanulas.hu"),
        (
            "online_reader_label",
            "Online böngésző linkjének felirata",
            "A Jóllét curriculum online böngészője",
        ),
        ("compiled_label", "Összeállítási dátum felirata", "Összeállítás"),
        ("published_revision_label", "Közzétett revízió megnevezése", "közzétett revízió"),
        ("source_snapshot_label", "Helyi forráspillanatkép megnevezése", "forráspillanatkép"),
        (
            "content_revision_label",
            "Helyi export tartalomrevíziójának megnevezése",
            "tartalomrevízió",
        ),
    ],
}


def default_texts():
    return {key: value for fields in GROUPS.values() for key, _label, value in fields}
