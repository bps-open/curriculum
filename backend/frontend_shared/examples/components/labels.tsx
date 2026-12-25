import { Field, Input, LabelsProvider } from "../../src";

export default function LabelsExample() {
  return (
    <div className="flex flex-col gap-5">
      <Field label="Megjegyzés" optional>
        <Input />
      </Field>
      <LabelsProvider language="en">
        <Field label="Note" optional>
          <Input />
        </Field>
      </LabelsProvider>
    </div>
  );
}
