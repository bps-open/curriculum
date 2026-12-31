import { fn } from "storybook/test";
import preview, { describe } from "../.storybook/preview";
import RichTextEditorExample from "../examples/components/rich-text-editor";
import { RichTextEditor } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Szerkesztők és média/RichTextEditor",
  id: "űrlap-richtexteditor",
  component: RichTextEditor,
  parameters: describe("rich-text-editor"),
  args: {
    label: "Leírás",
    value: "<p>Közös <strong>főzés</strong> a kertben:</p><ul><li>bevásárlás</li><li>előkészítés</li></ul>",
    onChange: fn(),
  },
});

export const Example = meta.story({ name: "Leírás formázása", render: () => <RichTextEditorExample /> });
export const Empty = meta.story({ name: "Üres", args: { value: "", placeholder: "Írd le a programot" } });
/** Nem szerkeszthető, de teljes kontrasztú és kijelölhető szöveg. */
export const ReadOnly = meta.story({ name: "Csak olvasható", args: { readOnly: true } });
/** Átmenetileg, például mentés közben. */
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
