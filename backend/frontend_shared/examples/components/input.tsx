import { useLabels, Field, Input } from "../../src";

export default function InputExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-5">
      <Field label={en ? "Title" : "Cím"}>
        <Input placeholder={en ? "Give the assignment a title" : "Adj címet a feladatnak"} />
      </Field>
      <Field
        label={en ? "Email address" : "E-mail-cím"}
        help={en ? "We send the confirmation here." : "Ide küldjük a visszaigazolást."}
      >
        <Input type="email" autoComplete="email" />
      </Field>
      <Field label={en ? "Places" : "Férőhely"} optional>
        <Input inputMode="numeric" defaultValue="24" />
      </Field>
    </div>
  );
}
