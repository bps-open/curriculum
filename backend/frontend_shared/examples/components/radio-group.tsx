import { useLabels, CheckboxField, FieldGroup, RadioGroup, RadioGroupItem } from "../../src";

export default function RadioGroupExample() {
  const en = useLabels().language === "en";
  return (
    <FieldGroup legend={en ? "Attendance" : "Részvétel módja"}>
      <RadioGroup
        defaultValue="onsite"
        aria-label={en ? "Attendance" : "Részvétel módja"}
        className="gap-0"
      >
        <CheckboxField label={en ? "In person" : "Személyesen"}>
          <RadioGroupItem value="onsite" />
        </CheckboxField>
        <CheckboxField label="Online">
          <RadioGroupItem value="online" />
        </CheckboxField>
      </RadioGroup>
    </FieldGroup>
  );
}
