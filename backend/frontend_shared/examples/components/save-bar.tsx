import { useState } from "react";
import { useLabels, Field, Input, SaveBar } from "../../src";

export default function SaveBarExample() {
  const en = useLabels().language === "en";
  const [saved, setSaved] = useState(en ? "Example module" : "Test modul");
  const [draft, setDraft] = useState(saved);
  return (
    <div className="flex flex-col gap-6">
      <Field label={en ? "Name" : "Név"}>
        <Input value={draft} onChange={(event) => setDraft(event.target.value)} />
      </Field>
      <SaveBar
        dirty={draft !== saved}
        saved={draft === saved}
        onCancel={() => setDraft(saved)}
        onSave={() => setSaved(draft)}
      />
    </div>
  );
}
