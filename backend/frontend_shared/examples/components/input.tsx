import { useLabels, Field, Input, Textarea } from "../../src";

export default function InputExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-5">
      <Field label={en ? "Title" : "Cím"}>
        <Input placeholder={en ? "Give the assignment a title" : "Adj címet a feladatnak"} />
      </Field>
      <Field label={en ? "Disabled field" : "Tiltott mező"}>
        <Input
          disabled
          defaultValue={en ? "Editing is disabled while saving" : "Mentés közben nem szerkeszthető"}
        />
      </Field>
      <Field label={en ? "Description" : "Leírás"}>
        <Textarea placeholder={en ? "What is the assignment?" : "Mi a feladat?"} />
      </Field>
    </div>
  );
}
