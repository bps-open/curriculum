import preview, { describe } from "../.storybook/preview";
import FieldExample from "../examples/components/field";
import { Checkbox, CheckboxField, Field, FieldGroup, FieldMessage, Input } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Field",
  id: "űrlap-field",
  component: Field,
  subcomponents: { FieldGroup, CheckboxField },
  parameters: describe("field"),
  args: { label: "Modul neve", children: <Input defaultValue="Test Érzelmek" /> },
  argTypes: { children: { control: false } },
});

export const Example = meta.story({ name: "Kapcsolati adatok", render: () => <FieldExample /> });
export const Basic = meta.story({ name: "Alap" });
export const Help = meta.story({
  name: "Segítséggel",
  args: { help: "Így jelenik meg a listában." },
});
/** A hiba a segítség helyére kerül, és a teendőt mondja meg. */
export const Invalid = meta.story({
  name: "Hibás",
  args: { error: "Adj nevet a modulnak.", children: <Input /> },
});
export const Optional = meta.story({ name: "Nem kötelező", args: { optional: true } });
/** A felirat több sorba törik, a mező alatta marad. */
export const LongLabel = meta.story({
  name: "Hosszú felirat keskeny helyen",
  args: {
    label: "Melyik mikroiskola csapatával közösen szervezitek a tavaszi projekthetet?",
    help: "Ha még nem dőlt el, hagyd üresen, később is megadhatod.",
  },
  decorators: [(Story) => <div className="max-w-64"><Story /></div>],
});
/** Összetartozó jelölőnégyzetek közös felirattal és hibával. */
export const Group = meta.story({
  name: "Csoport hibával",
  render: () => (
    <FieldGroup legend="Mely napokon jó?" aria-describedby="napok-hiba">
      {["Hétfő", "Szerda", "Péntek"].map((day) => (
        <CheckboxField key={day} label={day}>
          <Checkbox />
        </CheckboxField>
      ))}
      <FieldMessage id="napok-hiba" error>
        Válassz legalább egy napot.
      </FieldMessage>
    </FieldGroup>
  ),
});
