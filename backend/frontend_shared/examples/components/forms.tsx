import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import { useLabels, Alert, AlertTitle, Button, Field, Input, Select, Textarea } from "../../src";

const empty = { name: "", email: "", grade: "", note: "" };
type Values = typeof empty;
type Errors = Partial<Record<keyof Values, string>>;

export default function FormsExample() {
  const en = useLabels().language === "en";
  const [values, setValues] = useState(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);

  function check(next: Values): Errors {
    const found: Errors = {};
    if (!next.name.trim()) found.name = en ? "Enter the student’s name." : "Add meg a diák nevét.";
    if (!/^\S+@\S+\.\S+$/.test(next.email))
      found.email = en ? "Enter an e-mail address like anna@example.com." : "Adj meg egy e-mail-címet, például anna@example.com.";
    if (!next.grade) found.grade = en ? "Choose a grade." : "Válassz évfolyamot.";
    return found;
  }

  // New errors after sending: the keyboard and the screen reader continue at the first one.
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (attempt) form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [attempt]);
  useEffect(() => {
    if (saved) done.current?.focus();
  }, [saved]);

  function change(field: keyof Values, value: string) {
    const next = { ...values, [field]: value };
    setValues(next);
    // Nobody is told off while typing; a wrong field turns right as soon as it is.
    if (errors[field]) setErrors({ ...errors, [field]: check(next)[field] });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    let found = check(values);
    if (!Object.keys(found).length) {
      setSaving(true);
      await new Promise((resolve) => setTimeout(resolve, 700));
      setSaving(false);
      // Only the server knows this one; it still belongs to its field.
      if (values.email === "foglalt@example.com")
        found = { email: en ? "This address already belongs to a student. Enter another one." : "Ezzel a címmel már van diák. Adj meg másikat." };
    }
    setErrors(found);
    if (Object.keys(found).length) setAttempt(attempt + 1);
    else setSaved(values.name);
  }

  if (saved)
    return (
      <div ref={done} tabIndex={-1} className="flex max-w-xl flex-col items-start gap-4 outline-none">
        <Alert variant="success">
          <CheckCircle2 aria-hidden />
          <AlertTitle>{en ? `${saved} is on the list` : `${saved} felkerült a listára`}</AlertTitle>
        </Alert>
        <Button
          variant="outline"
          onClick={() => {
            setValues(empty);
            setSaved("");
          }}
        >
          {en ? "Add another student" : "Új diák felvétele"}
        </Button>
      </div>
    );
  return (
    <form
      ref={form}
      noValidate
      aria-label={en ? "New student" : "Új diák"}
      onSubmit={submit}
      className="flex max-w-xl flex-col gap-5"
    >
      <Field label={en ? "Name" : "Név"} error={errors.name}>
        <Input autoComplete="off" value={values.name} onChange={(event) => change("name", event.target.value)} />
      </Field>
      <Field
        label={en ? "E-mail address" : "E-mail-cím"}
        help={en ? "The invitation goes here." : "Ide érkezik a meghívó."}
        error={errors.email}
      >
        <Input
          type="email"
          autoComplete="off"
          value={values.email}
          onChange={(event) => change("email", event.target.value)}
        />
      </Field>
      <Field label={en ? "Grade" : "Évfolyam"} error={errors.grade}>
        <Select value={values.grade} onChange={(event) => change("grade", event.target.value)}>
          <option value="">{en ? "Choose a grade" : "Válassz évfolyamot"}</option>
          <option value="9">{en ? "Grade 9" : "9. évfolyam"}</option>
          <option value="10">{en ? "Grade 10" : "10. évfolyam"}</option>
        </Select>
      </Field>
      <Field label={en ? "Note" : "Megjegyzés"} optional>
        <Textarea rows={2} value={values.note} onChange={(event) => change("note", event.target.value)} />
      </Field>
      <Button type="submit" disabled={saving} className="self-start">
        {saving ? (en ? "Saving…" : "Mentés…") : en ? "Add student" : "Diák felvétele"}
      </Button>
    </form>
  );
}
