import { useState } from "react";
import { useLabels, Checkbox, CheckboxField, Field, FieldGroup, Input } from "../../src";

export default function FieldExample() {
  const en = useLabels().language === "en";
  const [email, setEmail] = useState("test");
  return (
    <div className="flex flex-col gap-5">
      <Field
        label={en ? "Name" : "Név"}
        help={en ? "This is how it appears in the list." : "Így jelenik meg a listában."}
      >
        <Input defaultValue={en ? "Demo Anna" : "Test Anna"} />
      </Field>
      <Field
        label={en ? "Email address" : "E-mail-cím"}
        error={
          email.includes("@")
            ? undefined
            : en
              ? "Enter a valid email address."
              : "Adj meg érvényes e-mail-címet."
        }
      >
        <Input value={email} onChange={(event) => setEmail(event.target.value)} />
      </Field>
      <Field label={en ? "Note" : "Megjegyzés"} optional>
        <Input />
      </Field>
      <FieldGroup
        legend={en ? "Notifications" : "Értesítések"}
        help={en ? "You can change these at any time." : "Bármikor módosíthatod."}
      >
        <CheckboxField label={en ? "New assignment" : "Új feladat"}>
          <Checkbox defaultChecked />
        </CheckboxField>
        <CheckboxField label={en ? "New feedback" : "Visszajelzés érkezett"}>
          <Checkbox />
        </CheckboxField>
      </FieldGroup>
    </div>
  );
}
