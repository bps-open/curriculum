import { useState } from "react";
import { Field, FilterBar, FilterSheet, SearchInput, Select } from "../../src";

export default function FilterBarExample() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [grade, setGrade] = useState("9");
  return (
    <>
      <FilterBar
        search={<SearchInput label="Keresés" placeholder="Név" value={query} onSearch={setQuery} />}
        filterCount={grade ? 1 : 0}
        onOpenFilters={() => {
          setDraft(grade);
          setOpen(true);
        }}
        chips={
          grade ? [{ key: "grade", label: `${grade}. évfolyam`, onRemove: () => setGrade("") }] : []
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
        <Field label="Évfolyam">
          <Select value={draft} onChange={(event) => setDraft(event.target.value)}>
            <option value="">Mind</option>
            <option value="9">9. évfolyam</option>
            <option value="10">10. évfolyam</option>
          </Select>
        </Field>
      </FilterSheet>
    </>
  );
}
