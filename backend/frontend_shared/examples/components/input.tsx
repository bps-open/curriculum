import { Field, Input, Textarea } from "../../src";

export default function InputExample() {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Cím">
        <Input placeholder="Adj címet a feladatnak" />
      </Field>
      <Field label="Tiltott mező">
        <Input disabled defaultValue="Mentés közben nem szerkeszthető" />
      </Field>
      <Field label="Leírás">
        <Textarea placeholder="Mi a feladat?" />
      </Field>
    </div>
  );
}
