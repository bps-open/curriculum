import { useState } from "react";
import { useLabels, Button, DensityContext, Field, Input, Select, type Density } from "../../src";

// Alkalmazásban az AppFrame density propja teszi ki mindkettőt.
export default function DensityExample() {
  const en = useLabels().language === "en";
  const [density, setDensity] = useState<Density>("admin");
  return (
    <div className="flex flex-col gap-6">
      <Field label={en ? "Mode" : "Mód"}>
        <Select value={density} onChange={(event) => setDensity(event.target.value as Density)}>
          <option value="comfortable">{en ? "Comfortable" : "Levegős"}</option>
          <option value="compact">{en ? "Compact" : "Sűrű"}</option>
          <option value="admin">Admin</option>
        </Select>
      </Field>
      <DensityContext.Provider value={density}>
        <div data-density={density} className="flex flex-col items-start gap-4 border-t pt-6">
          <Field label={en ? "Module name" : "Modul neve"}>
            <Input defaultValue={en ? "Example Emotions" : "Test Érzelmek"} />
          </Field>
          <Button>{en ? "Save" : "Mentés"}</Button>
        </div>
      </DensityContext.Provider>
    </div>
  );
}
