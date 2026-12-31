import preview, { describe } from "../.storybook/preview";
import RadioGroupExample from "../examples/components/radio-group";
import { CheckboxField, FieldGroup, FieldMessage, RadioGroup, RadioGroupItem } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/RadioGroup",
  id: "űrlap-radiogroup",
  component: RadioGroup,
  parameters: describe("radio-group"),
});

export const Example = meta.story({ name: "Részvétel módja", render: () => <RadioGroupExample /> });
/** Nincs előre kiválasztott érték: a hiba mondja meg, hogy választani kell. */
export const Invalid = meta.story({
  name: "Hibás",
  render: () => (
    <FieldGroup legend="Részvétel módja" aria-describedby="reszvetel-hiba">
      <RadioGroup aria-label="Részvétel módja" className="gap-0">
        <CheckboxField label="Személyesen">
          <RadioGroupItem value="onsite" />
        </CheckboxField>
        <CheckboxField label="Online">
          <RadioGroupItem value="online" />
        </CheckboxField>
      </RadioGroup>
      <FieldMessage id="reszvetel-hiba" error>
        Válaszd ki, hogyan veszel részt.
      </FieldMessage>
    </FieldGroup>
  ),
});
/** Az egyik lehetőség nem választható; a segítség mondja meg, miért. */
export const Disabled = meta.story({
  name: "Tiltott lehetőség",
  render: () => (
    <FieldGroup legend="Részvétel módja">
      <RadioGroup defaultValue="online" aria-label="Részvétel módja" className="gap-0">
        <CheckboxField label="Személyesen" help="Betelt.">
          <RadioGroupItem value="onsite" disabled />
        </CheckboxField>
        <CheckboxField label="Online">
          <RadioGroupItem value="online" />
        </CheckboxField>
      </RadioGroup>
    </FieldGroup>
  ),
});
/** Magyarázat minden lehetőséghez, ha a név magában nem elég a döntéshez. */
export const WithHelp = meta.story({
  name: "Magyarázattal",
  render: () => (
    <FieldGroup legend="Ki láthatja?">
      <RadioGroup defaultValue="team" aria-label="Ki láthatja?" className="gap-0">
        <CheckboxField label="Csak a csapat" help="A csapat mentorai és diákjai.">
          <RadioGroupItem value="team" />
        </CheckboxField>
        <CheckboxField label="Az egész iskola" help="Minden bejelentkezett diák és mentor.">
          <RadioGroupItem value="school" />
        </CheckboxField>
      </RadioGroup>
    </FieldGroup>
  ),
});
