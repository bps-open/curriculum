// Export public terminology only; never bundle the backend schema or curriculum data.
import { readFileSync, writeFileSync } from "node:fs";
const content = JSON.parse(
  readFileSync(
    new URL("../../formats/schema/bps-curriculum.schema.json", import.meta.url),
  ),
);
const graph = JSON.parse(
  readFileSync(
    new URL("../../formats/schema/learning-graph.schema.json", import.meta.url),
  ),
);
const defs = content.$defs;
const terms = [];
function add(id, en, hu, definition, source, group, note = "") {
  if (!definition || !hu || !en) throw new Error(`Missing terminology: ${id}`);
  terms.push({ id, en, hu, definition, source, group, note });
}
const entityTypes = content.properties.entities.items.properties.type.enum;
for (const key of [
  "Curriculum",
  ...entityTypes.map((type) => type[0].toUpperCase() + type.slice(1)),
  "Outcome",
]) {
  const def = defs[key];
  const notes = {
    Curriculum:
      "A fájlokra és mappákra utaló eredeti leírás a csereformátumot magyarázza. A futó alkalmazás Django-adatbázist használ.",
    Programme:
      "Itt a Programme rendezett modulsorozatot jelent. A felület Tanulási ív nézete ennél tágabb: célokat és kapcsolataikat is bemutathatja. Nem azonos a Thread típussal.",
    Unit: "A modul a BPS-ben több foglalkozásból álló tanulási–tanítási egység. Egy egyszeri workshop önálló foglalkozás, nem modul. A készülő modulterv fokozatosan felépíthető; a több foglalkozás a kész egység meghatározása, nem az első mentés feltétele. A curriculum Unit megosztható modulterv vagy modulváz; a MyBPS Module egy konkrétan meghirdetett modult is leírhat. Ugyanannak a BPS-fogalomnak eltérő reprezentációi. A 12 hetes időkeret nem általános adatbázis-korlát. Tudástári háttér: Modulok – a tanulásszervezés alapegységei (guide-599).",
    Thread:
      "A típus létezése nem jelenti, hogy minden területen rögzítettük már a tanulási szálakat. A közös szálhoz tartozás nem bizonyít előfeltételt.",
  };
  add(
    key === "Outcome" ? "outcome" : key[0].toLowerCase() + key.slice(1),
    key === "Outcome" ? "Learning outcome" : key,
    def["x-hu"].label,
    def["x-hu"].definition,
    `content#/$defs/${key}`,
    "Tartalmi fogalmak",
    notes[key],
  );
}
const stage = defs.StageId;
add(
  "stage",
  "Pedagogical stage",
  "Pedagógiai szakasz",
  "A kurikulum szakaszszótárának egy eleme, amely évfolyamokat foghat össze. Nem önálló foglalkozás és nem előfeltétel.",
  "content#/$defs/StageId",
  "Időbeli elhelyezés",
  "Felületi magyarázat. A sémában a StageId a vocabularies.stages egy kulcsa. " +
    stage.description,
);
const outcomeNames = {
  knowledge: ["Knowledge", "Ismeret"],
  understanding: ["Understanding", "Megértés"],
  skill: ["Skill", "Készség"],
  habit: ["Habit", "Szokás"],
  attitude: ["Attitude", "Attitűd"],
};
for (const { $ref } of defs.Goal.oneOf) {
  const kind = $ref.split("/").pop();
  const term = defs[kind];
  add(
    kind,
    term.title,
    term["x-hu"].label,
    term["x-hu"].definition,
    `content${$ref}`,
    "Eredményfajták",
  );
}
for (const kind of defs.Outcome.properties.kind.enum) {
  const [en, hu] = outcomeNames[kind] ?? [];
  add(
    kind,
    en,
    hu,
    defs.Outcome.properties.kind["x-hu"].definition,
    "content#/$defs/Outcome/properties/kind",
    "Korábbi célbesorolások",
  );
}
const relations = {
  requires: [
    "Required prerequisite",
    "Szükséges előfeltétel",
    "A forrásként megjelölt cél megtanulásához a célpontként hivatkozott tanulási eredmény szükséges. A → B azt jelenti: A megtanulásához B kell.",
  ],
  recommended: [
    "Recommended prior knowledge",
    "Ajánlott előzetes tudás",
    "A forrásként megjelölt célhoz a célpontként hivatkozott eredmény ajánlott előzetes tudás. Nem kötelező előfeltétel.",
  ],
  usesConcept: [
    "Uses concept",
    "Fogalmat használ",
    "Tanulási eredményből fogalomra mutat: az eredmény ehhez a fogalomhoz kapcsolódik. Ez nem állít előfeltételt.",
  ],
  progressesTo: [
    "Progresses to",
    "Fejlődési kapcsolat",
    "A forrásként megjelölt eredményből a célpontként megjelölt későbbi eredmény felé vezető fejlődési lépés. Nem azonos a szükséges előfeltétellel.",
  ],
};
for (const relation of graph.properties.relations.items.properties.relation
  .enum) {
  const [en, hu, text] = relations[relation] ?? [];
  add(
    relation,
    en,
    hu,
    text,
    "graph#/properties/relations/items/properties/relation",
    "Tanulási kapcsolatok",
    "Szerkesztett jelentésmagyarázat a megvalósított tanulási adatmodell alapján; a kód és a megengedett típusok a sémából származnak.",
  );
}
const depthNames = {
  introduce: [
    "Introduce",
    "Bevezetés",
    "Az eredmény bevezetése az adott szakaszban vagy évfolyamon.",
  ],
  deepen: [
    "Deepen",
    "Elmélyítés",
    "A tanulási eredményhez kapcsolódó tudás elmélyítése.",
  ],
  apply: ["Apply", "Alkalmazás", "A tudás alkalmazása az adott elhelyezésben."],
  transfer: [
    "Transfer",
    "Új helyzetben használat",
    "A tudás átvitele és használata új helyzetben.",
  ],
};
for (const depth of graph.properties.placements.items.properties.depth.enum) {
  const [en, hu, text] = depthNames[depth] ?? [];
  add(
    depth,
    en,
    hu,
    text,
    "graph#/properties/placements/items/properties/depth",
    "Tanulási mélység",
    "Szerkesztett jelentésmagyarázat. A mélység csak rögzített elhelyezésből származhat, nem következik automatikusan a szakasz sorszámából.",
  );
}
add(
  "placement",
  "Learning placement",
  "Tanulási elhelyezés",
  "Egy tanulási eredmény szakaszhoz és/vagy évfolyamhoz rendelése, a tanulási mélységgel és opcionális indoklással. Ugyanannak az eredménynek több elhelyezése is lehet.",
  "graph#/properties/placements",
  "Időbeli elhelyezés",
  "Szerkesztett jelentésmagyarázat a LearningPlacement adatmodell alapján.",
);
for (const [id, en, key, property] of [
  ["supports", "Contributes to an outcome", "Outcome", "supports"],
  ["broader", "Broader concept", "Concept", "broader"],
  ["related", "Related concept", "Concept", "related"],
]) {
  const field = defs[key].properties[property];
  add(
    id,
    en,
    field["x-hu"].label,
    field["x-hu"].definition,
    `content#/$defs/${key}/properties/${property}`,
    "További kapcsolatok",
    id === "supports"
      ? "A célhoz való hozzájárulás nem előfeltétel. A kapcsolat mennyisége önmagában nem bizonyít pedagógiai lefedettséget."
      : "Fogalmi kapcsolat; nem előfeltétel és nem tanítási sorrend.",
  );
}
const result = {
  sources: [
    { key: "content", id: content.$id, title: content.title },
    { key: "graph", id: graph.$id, title: graph.title },
  ],
  terms,
};
const path = new URL("../src/glossary.generated.json", import.meta.url);
const output = JSON.stringify(result, null, 2) + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(path, "utf8") !== output)
    throw new Error("Stale terminology: run npm run glossary:generate");
} else writeFileSync(path, output);
console.log("Schema terminology is up to date.");
