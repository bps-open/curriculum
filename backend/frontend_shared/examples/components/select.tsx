import { Field, Select } from "../../src";

export default function SelectExample() {
  return (
    <Field label="Évfolyam">
      <Select defaultValue="9">
        <option value="8">8. évfolyam</option>
        <option value="9">9. évfolyam</option>
        <option value="10">10. évfolyam</option>
      </Select>
    </Field>
  );
}
