import { useState } from "react";
import { useLabels, Field, FilterBar, FilterSheet, SearchInput, Select } from "../../src";

export default function FilterBarExample() {
  const en = useLabels().language === "en";
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [grade, setGrade] = useState("9");
  return (
    <>
      <FilterBar
        search={
          <SearchInput
            label={en ? "Search" : "Keresés"}
            placeholder={en ? "Name" : "Név"}
            value={query}
            onSearch={setQuery}
          />
        }
        filterCount={grade ? 1 : 0}
        onOpenFilters={() => {
          setDraft(grade);
          setOpen(true);
        }}
        chips={
          grade
            ? [
                {
                  key: "grade",
                  label: en ? `Grade ${grade}` : `${grade}. évfolyam`,
                  onRemove: () => setGrade(""),
                },
              ]
            : []
        }
        onClearAll={() => {
          setGrade("");
          setQuery("");
        }}
      />
      <FilterSheet
        open={open}
        onOpenChange={setOpen}
        onApply={() => {
          setGrade(draft);
          setOpen(false);
        }}
        onReset={() => setDraft("")}
      >
        <Field label={en ? "Grade" : "Évfolyam"}>
          <Select value={draft} onChange={(event) => setDraft(event.target.value)}>
            <option value="">{en ? "All" : "Mind"}</option>
            <option value="9">{en ? "Grade 9" : "9. évfolyam"}</option>
            <option value="10">{en ? "Grade 10" : "10. évfolyam"}</option>
          </Select>
        </Field>
      </FilterSheet>
    </>
  );
}
