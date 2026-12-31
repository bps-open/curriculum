import preview, { describe } from "../.storybook/preview";
import SelectExample from "../examples/components/select";
import { Field, Select } from "../src";

const meta = preview.meta({
  title: "02 Komponensek/Adatbevitel/Select",
  id: "űrlap-select",
  component: Select,
  parameters: describe("select"),
});

export const Example = meta.story({ name: "Évfolyam választása", render: () => <SelectExample /> });
/** Az első lehetőség mondja meg, mit kell választani. */
export const Empty = meta.story({
  name: "Még nincs választás",
  render: () => (
    <Field label="Évfolyam">
      <Select defaultValue="">
        <option value="" disabled>
          Válassz évfolyamot
        </option>
        <option>9. évfolyam</option>
        <option>10. évfolyam</option>
      </Select>
    </Field>
  ),
});
export const Invalid = meta.story({
  name: "Hibás",
  render: () => (
    <Field label="Évfolyam" error="Válassz évfolyamot.">
      <Select defaultValue="">
        <option value="">Válassz évfolyamot</option>
        <option>9. évfolyam</option>
      </Select>
    </Field>
  ),
});
export const Disabled = meta.story({
  name: "Tiltott",
  args: { disabled: true, "aria-label": "Évfolyam", children: <option>9. évfolyam</option> },
});
/** Zárva a vége levágódik. Hosszú nevekhez SearchSelect való. */
export const LongOption = meta.story({
  name: "Hosszú lehetőség",
  render: () => (
    <div className="max-w-64">
      <Field label="Terület">
        <Select>
          <option>Test Önismeret, kapcsolatok és közösségi felelősségvállalás</option>
          <option>Test Mozgás</option>
        </Select>
      </Field>
    </div>
  ),
});
