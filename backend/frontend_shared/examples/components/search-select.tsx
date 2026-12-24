import { useState } from "react";
import { SearchSelect } from "../../src";

const schools = [
  { value: "1", label: "Test Kék iskola" },
  { value: "2", label: "Test Zöld iskola" },
  { value: "3", label: "Test Őszi iskola" },
];
const people = [
  { value: "1", label: "Test Ágnes" },
  { value: "2", label: "Test Zoltán" },
];

export default function SearchSelectExample() {
  const [school, setSchool] = useState<string | null>(null);
  const [managers, setManagers] = useState<string[]>(["1"]);
  return (
    <div className="flex flex-col gap-5">
      <SearchSelect label="Iskola" options={schools} value={school} onValueChange={setSchool} />
      <SearchSelect
        label="Kezelők"
        multiple
        options={people}
        value={managers}
        onValueChange={setManagers}
      />
    </div>
  );
}
