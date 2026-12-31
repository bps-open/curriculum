import preview, { describe } from "../.storybook/preview";
import TextareaExample from "../examples/components/textarea";
import { Field, Textarea } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Textarea",
  id: "textarea",
  component: Textarea,
  parameters: describe("textarea"),
  args: { "aria-label": "Leírás", placeholder: "Mi a feladat?" },
});

export const Example = meta.story({ name: "Leírás karakterszámlálóval", render: () => <TextareaExample /> });
export const Empty = meta.story({ name: "Üres" });
export const Invalid = meta.story({
  name: "Hibás",
  render: () => (
    <Field label="Indoklás" error="Írd le egy mondatban, miért utasítod el.">
      <Textarea />
    </Field>
  ),
});
export const Disabled = meta.story({
  name: "Tiltott",
  args: { disabled: true, defaultValue: "Mentés közben nem szerkeszthető." },
});
/** A mező görgethető, a sarkánál húzva nagyobb lehet. */
export const LongContent = meta.story({
  name: "Hosszú szöveg",
  args: {
    rows: 3,
    defaultValue:
      "A diákok párokban dolgoznak. Először mindenki leírja, mit érzett egy közös helyzetben, aztán összevetik a leírásokat.\n\nA második részben a csapat három szabályt fogalmaz meg arra, hogyan szóljanak egymáshoz vita közben.\n\nA harmadik részben kipróbálják a szabályokat egy eljátszott helyzetben.",
  },
});
