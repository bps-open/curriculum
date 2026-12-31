import { Wrench } from "lucide-react";
import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import MarkdownEditorExample from "../examples/components/markdown-editor";
import { MarkdownEditor } from "../src";

const entities: Record<string, { type: string; title: string }> = {
  "tool/hangulatmero": { type: "tool", title: "Test Hangulatmérő" },
};
const searchEntities = async () =>
  Object.entries(entities).map(([ref, entity]) => ({ ref, ...entity }));
const resolveEntity = (ref: string) => entities[ref] ?? null;

const meta = preview.meta({
  title: "02 Komponensek/Szerkesztők és média/MarkdownEditor",
  id: "űrlap-markdowneditor",
  component: MarkdownEditor,
  parameters: describe("markdown-editor"),
  args: {
    label: "Leírás",
    value: "A [[tool/hangulatmero]] segít.\n\n- első\n- második",
    onChange: fn(),
    searchEntities,
    resolveEntity,
    entityTypes: { tool: { label: "Eszköz", icon: Wrench } },
  },
});

export const Example = meta.story({ name: "Tananyag elemhivatkozással", render: () => <MarkdownEditorExample /> });
export const Empty = meta.story({ name: "Üres", args: { value: "", placeholder: "Kezdj el írni, vagy nyomj / jelet" } });
/** Olyan elemre mutat, amely már nincs meg: a hivatkozás sötétvörös, és a kártyája kiírja a hibát. */
export const BrokenLink = meta.story({
  name: "Hibás hivatkozás",
  args: { value: "Használd a [[tool/torolt-eszkoz]] eszközt." },
});
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
