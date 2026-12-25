import { useLabels, Checkbox, CheckboxField } from "../../src";

export default function CheckboxExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col">
      <CheckboxField label={en ? "I checked the content" : "Ellenőriztem a tartalmat"}>
        <Checkbox defaultChecked />
      </CheckboxField>
      <CheckboxField
        label={en ? "Show in the public list" : "Megjelenik a nyilvános listában"}
        help={en ? "Takes effect after saving." : "Mentés után lép életbe."}
      >
        <Checkbox />
      </CheckboxField>
      <CheckboxField label={en ? "Disabled" : "Tiltott"}>
        <Checkbox disabled />
      </CheckboxField>
    </div>
  );
}
