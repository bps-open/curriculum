import { useMemo, useState } from "react";
import { BookOpen, Wrench } from "lucide-react";
import { useLabels, MarkdownEditor, type LinkedEntity } from "../../src";

export default function MarkdownEditorExample() {
  const en = useLabels().language === "en";
  const { entityTypes, searchEntities, resolveEntity } = useMemo(() => createEntities(en), [en]);
  function createEntities(en: boolean) {
    const entities: Record<string, LinkedEntity> = {
      "tool/hangulatmero": {
        type: "tool",
        title: en ? "Example Mood tracker" : "Test Hangulatmérő",
      },
      "unit/erzelmek": {
        type: "unit",
        title: en ? "Example Emotions module" : "Test Érzelmek modul",
      },
    };
    const entityTypes = {
      tool: { label: en ? "Tool" : "Eszköz", icon: Wrench },
      unit: { label: en ? "Module" : "Modul", icon: BookOpen },
    };
    const searchEntities = async (query: string) =>
      Object.entries(entities)
        .map(([ref, entity]) => ({ ref, ...entity }))
        .filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()));
    const resolveEntity = (ref: string) => entities[ref] ?? null;
    return { entityTypes, searchEntities, resolveEntity };
  }

  const openEntity = () => {};

  const [body, setBody] = useState(
    en
      ? "## Introduction\n\nTry [[tool/hangulatmero]].\n\n- first\n- second"
      : "## Bevezetés\n\nA [[tool/hangulatmero]] segít.\n\n- első\n- második",
  );
  return (
    <MarkdownEditor
      label={en ? "Description" : "Leírás"}
      value={body}
      onChange={setBody}
      searchEntities={searchEntities}
      resolveEntity={resolveEntity}
      onOpen={openEntity}
      entityTypes={entityTypes}
    />
  );
}
