import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { useLabels, Alert, AlertDescription, AlertTitle, Field, Input, SaveBar, Select } from "../../src";

export default function SaveBarExample() {
  const en = useLabels().language === "en";
  const [saved, setSaved] = useState(en ? "Example open day" : "Test nyílt nap");
  const [draft, setDraft] = useState(saved);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  const [next, setNext] = useState("ok");

  async function save() {
    setSaving(true);
    setFailed(false);
    await new Promise((resolve) => setTimeout(resolve, 700));
    setSaving(false);
    if (next === "fail") {
      setNext("ok");
      setFailed(true);
    } else setSaved(draft);
  }
  return (
    <div className="flex flex-col gap-6">
      {failed && (
        <Alert variant="destructive">
          <CircleAlert aria-hidden />
          <AlertTitle>{en ? "Unable to save" : "Nem sikerült menteni"}</AlertTitle>
          <AlertDescription>
            {en ? "What you typed is still here. Try again." : "A beírt adat megmaradt. Próbáld újra."}
          </AlertDescription>
        </Alert>
      )}
      <Field label={en ? "Name" : "Név"}>
        <Input value={draft} disabled={saving} onChange={(event) => setDraft(event.target.value)} />
      </Field>
      <Field label={en ? "Try it out: the next save" : "Kipróbálás: a következő mentés"} className="max-w-xs">
        <Select value={next} onChange={(event) => setNext(event.target.value)}>
          <option value="ok">{en ? "Succeeds" : "Sikerül"}</option>
          <option value="fail">{en ? "Fails" : "Nem sikerül"}</option>
        </Select>
      </Field>
      <SaveBar
        dirty={draft !== saved}
        saving={saving}
        saved={draft === saved}
        onCancel={() => {
          setDraft(saved);
          setFailed(false);
        }}
        onSave={() => void save()}
      />
    </div>
  );
}
