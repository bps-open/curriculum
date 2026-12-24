import { useState } from "react";
import { Checkbox, CheckboxField, Field, FieldGroup, Input } from "../../src";

export default function FieldExample() {
  const [email, setEmail] = useState("test");
  return (
    <div className="flex flex-col gap-5">
      <Field label="Név" help="Így jelenik meg a listában.">
        <Input defaultValue="Test Anna" />
      </Field>
      <Field
        label="E-mail-cím"
        error={email.includes("@") ? undefined : "Adj meg érvényes e-mail-címet."}
      >
        <Input value={email} onChange={(event) => setEmail(event.target.value)} />
      </Field>
      <Field label="Megjegyzés" optional>
        <Input />
      </Field>
      <FieldGroup legend="Értesítések" help="Bármikor módosíthatod.">
        <CheckboxField label="Új feladat">
          <Checkbox defaultChecked />
        </CheckboxField>
        <CheckboxField label="Visszajelzés érkezett">
          <Checkbox />
        </CheckboxField>
      </FieldGroup>
    </div>
  );
}
