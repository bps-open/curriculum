import { useState } from "react";
import { BookOpen, Wrench } from "lucide-react";
import { MarkdownEditor, type LinkedEntity } from "../../src";

const entities: Record<string, LinkedEntity> = {
  "tool/hangulatmero": { type: "tool", title: "Test Hangulatmérő" },
  "unit/erzelmek": { type: "unit", title: "Test Érzelmek modul" },
};
const entityTypes = {
  tool: { label: "Eszköz", icon: Wrench },
  unit: { label: "Modul", icon: BookOpen },
};
// A komponensen kívül vannak (vagy useCallback kell), hogy ne változzanak rendereléskor.
const searchEntities = async (query: string) =>
  Object.entries(entities)
    .map(([ref, entity]) => ({ ref, ...entity }))
    .filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()));
const resolveEntity = (ref: string) => entities[ref] ?? null;
const openEntity = () => {};

export default function MarkdownEditorExample() {
  const [body, setBody] = useState("## Bevezetés\n\nA [[tool/hangulatmero]] segít.\n\n- első\n- második");
  return (
    <MarkdownEditor
      label="Leírás"
      value={body}
      onChange={setBody}
      searchEntities={searchEntities}
      resolveEntity={resolveEntity}
      onOpen={openEntity}
      entityTypes={entityTypes}
    />
  );
}
