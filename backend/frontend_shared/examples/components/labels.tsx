import { Field, Input, LabelsProvider, useLabels } from "../../src";

export default function LabelsExample() {
  const en = useLabels().language === "en";
  return (
    <div className="flex flex-col gap-5">
      {!en && (
        <Field label="Megjegyzés" optional>
          <Input />
        </Field>
      )}
      <LabelsProvider language="en">
        <div lang="en">
          <Field label="Note" optional>
            <Input />
          </Field>
        </div>
      </LabelsProvider>
    </div>
  );
}
