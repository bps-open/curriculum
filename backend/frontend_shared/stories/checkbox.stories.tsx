import preview, { describe } from "../.storybook/preview";
import CheckboxExample from "../examples/components/checkbox";
import { Checkbox, CheckboxField, FieldGroup, FieldMessage } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Checkbox",
  id: "űrlap-checkbox",
  component: Checkbox,
  parameters: describe("checkbox"),
  args: { "aria-label": "Ellenőriztem a tartalmat" },
});

export const Example = meta.story({ name: "Az űrlappal mentett beállítások", render: () => <CheckboxExample /> });
export const Unchecked = meta.story({ name: "Üres" });
export const Checked = meta.story({ name: "Bejelölve", args: { defaultChecked: true } });
export const Disabled = meta.story({ name: "Tiltott", args: { disabled: true } });
/** Kötelező jelölés hiánya: a FieldMessage írja ki a csoport végén. */
export const Invalid = meta.story({
  name: "Hibás",
  render: () => (
    <FieldGroup legend="Adatkezelés" aria-describedby="adatkezeles-hiba">
      <CheckboxField label="Elfogadom az adatkezelési tájékoztatót">
        <Checkbox aria-invalid />
      </CheckboxField>
      <FieldMessage id="adatkezeles-hiba" error>
        A jelentkezéshez el kell fogadnod.
      </FieldMessage>
    </FieldGroup>
  ),
});
/** A felirat több sorba törik, a jelölőnégyzet az első sorhoz igazodik. */
export const LongLabel = meta.story({
  name: "Hosszú felirat keskeny helyen",
  render: () => (
    <div className="max-w-64">
      <CheckboxField label="Hozzájárulok, hogy a projekthétről készült fényképek megjelenjenek az iskola belső oldalán">
        <Checkbox />
      </CheckboxField>
    </div>
  ),
});
