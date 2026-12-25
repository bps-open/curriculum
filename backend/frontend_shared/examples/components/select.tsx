import { useLabels, Field, Select } from "../../src";

export default function SelectExample() {
  const en = useLabels().language === "en";
  return (
    <Field label={en ? "Grade" : "Évfolyam"}>
      <Select defaultValue="9">
        <option value="8">{en ? "Grade 8" : "8. évfolyam"}</option>
        <option value="9">{en ? "Grade 9" : "9. évfolyam"}</option>
        <option value="10">{en ? "Grade 10" : "10. évfolyam"}</option>
      </Select>
    </Field>
  );
}
