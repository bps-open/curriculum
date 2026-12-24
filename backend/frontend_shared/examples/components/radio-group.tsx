import { CheckboxField, FieldGroup, RadioGroup, RadioGroupItem } from "../../src";

export default function RadioGroupExample() {
  return (
    <FieldGroup legend="Részvétel módja">
      <RadioGroup defaultValue="onsite" aria-label="Részvétel módja" className="gap-0">
        <CheckboxField label="Személyesen">
          <RadioGroupItem value="onsite" />
        </CheckboxField>
        <CheckboxField label="Online">
          <RadioGroupItem value="online" />
        </CheckboxField>
      </RadioGroup>
    </FieldGroup>
  );
}
