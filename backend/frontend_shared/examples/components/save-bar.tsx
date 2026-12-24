import { useState } from "react";
import { Field, Input, SaveBar } from "../../src";

export default function SaveBarExample() {
  const [saved, setSaved] = useState("Test modul");
  const [draft, setDraft] = useState(saved);
  return (
    <div className="flex flex-col gap-6">
      <Field label="Név">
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
