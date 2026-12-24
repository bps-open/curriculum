import { useState } from "react";
import { Button, DensityContext, Field, Input, Select, type Density } from "../../src";

// Alkalmazásban az AppFrame density propja teszi ki mindkettőt.
export default function DensityExample() {
  const [density, setDensity] = useState<Density>("admin");
  return (
    <div className="flex flex-col gap-6">
      <Field label="Mód">
        <Select value={density} onChange={(event) => setDensity(event.target.value as Density)}>
          <option value="comfortable">Levegős</option>
          <option value="compact">Sűrű</option>
          <option value="admin">Admin</option>
        </Select>
      </Field>
      <DensityContext.Provider value={density}>
        <div data-density={density} className="flex flex-col items-start gap-4 border-t pt-6">
          <Field label="Modul neve">
            <Input defaultValue="Test Érzelmek" />
          </Field>
          <Button>Mentés</Button>
        </div>
      </DensityContext.Provider>
    </div>
  );
}
