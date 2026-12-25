import { useState } from "react";
import { useLabels, SearchSelect } from "../../src";

export default function SearchSelectExample() {
  const en = useLabels().language === "en";
  const schools = [
    { value: "1", label: en ? "Example Blue School" : "Test Kék iskola" },
    { value: "2", label: en ? "Example Green School" : "Test Zöld iskola" },
    { value: "3", label: en ? "Example Autumn School" : "Test Őszi iskola" },
  ];
  const people = [
    { value: "1", label: en ? "Demo Agnes" : "Test Ágnes" },
    { value: "2", label: en ? "Demo Zoltan" : "Test Zoltán" },
  ];

  const [school, setSchool] = useState<string | null>(null);
  const [managers, setManagers] = useState<string[]>(["1"]);
  return (
    <div className="flex flex-col gap-5">
      <SearchSelect
        label={en ? "School" : "Iskola"}
        options={schools}
        value={school}
        onValueChange={setSchool}
      />
      <SearchSelect
        label={en ? "Managers" : "Kezelők"}
        multiple
        options={people}
        value={managers}
        onValueChange={setManagers}
      />
    </div>
  );
}
