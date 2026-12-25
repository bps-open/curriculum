import { useState } from "react";
import {
  Button,
  CheckboxField,
  DensityContext,
  Field,
  Input,
  List,
  ListRow,
  RadioGroup,
  RadioGroupItem,
  useLabels,
  DESK_QUERY,
  useMediaQuery,
  useScreenDensity,
  type Density,
} from "../../src";

export default function DensityExample() {
  const en = useLabels().language === "en";
  const [requested, setRequested] = useState<Density>("comfortable");
  const desktop = useMediaQuery(DESK_QUERY);
  const density = useScreenDensity(requested) ?? "comfortable";
  const modules = en
    ? ["Emotions", "Relationships", "Communication", "Decisions"]
    : ["Érzelmek", "Kapcsolatok", "Kommunikáció", "Döntések"];
  return (
    <div className="flex flex-col gap-4">
      <RadioGroup
        aria-label={en ? "Row height" : "Sormagasság"}
        className="flex flex-wrap gap-x-5 gap-y-0"
        value={density}
        onValueChange={(value) => setRequested(value as Density)}
      >
        <CheckboxField label={en ? "Comfortable · 56 px" : "Levegős · 56 px"}>
          <RadioGroupItem value="comfortable" />
        </CheckboxField>
        <CheckboxField label={en ? "Compact · 44 px" : "Sűrű · 44 px"}>
          <RadioGroupItem value="compact" />
        </CheckboxField>
        {desktop && (
          <CheckboxField label="Admin · 36 px">
            <RadioGroupItem value="admin" />
          </CheckboxField>
        )}
      </RadioGroup>
      <DensityContext.Provider value={density}>
        <div data-density={density} className="flex flex-col gap-4">
          <List className="rounded-lg border px-4">
            {modules.map((title, index) => (
              <ListRow
                key={title}
                className="min-h-[var(--row-h)] py-0"
                title={title}
                aside={en ? `${index + 3} sessions` : `${index + 3} alkalom`}
              />
            ))}
          </List>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={en ? "Module name" : "Modul neve"} className="min-w-0 flex-1">
              <Input defaultValue={modules[0]} />
            </Field>
            <Button>{en ? "Save" : "Mentés"}</Button>
          </div>
        </div>
      </DensityContext.Provider>
    </div>
  );
}
