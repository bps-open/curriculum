import { Checkbox, CheckboxField } from "../../src";

export default function CheckboxExample() {
  return (
    <div className="flex flex-col">
      <CheckboxField label="Ellenőriztem a tartalmat">
        <Checkbox defaultChecked />
      </CheckboxField>
      <CheckboxField label="Megjelenik a nyilvános listában" help="Mentés után lép életbe.">
        <Checkbox />
      </CheckboxField>
      <CheckboxField label="Tiltott">
        <Checkbox disabled />
      </CheckboxField>
    </div>
  );
}
