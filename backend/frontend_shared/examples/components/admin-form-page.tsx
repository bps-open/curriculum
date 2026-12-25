import { useState } from "react";
import {
  useLabels,
  AdminFormPage,
  AdminPageHeader,
  Field,
  FieldRow,
  FormSection,
  HistoryList,
  Input,
  SaveBar,
  Select,
  Textarea,
} from "../../src";

export default function AdminFormPageExample() {
  const en = useLabels().language === "en";
  const initial = { name: en ? "Example Emotions" : "Test Érzelmek", grade: "9", description: "" };

  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return (
    <main className="flex min-h-dvh flex-col px-[var(--screen-padding)] pt-6">
      <AdminFormPage
        header={<AdminPageHeader eyebrow={en ? "Module" : "Modul"} title={saved.name} />}
        aside={
          <HistoryList
            entries={[
              {
                id: 1,
                title: en ? "Module created" : "Modul létrehozva",
                meta: en ? "Demo Dora · 10 December 2026" : "Test Dóra · 2026. december 10.",
              },
            ]}
          />
        }
        saveBar={
          <SaveBar dirty={dirty} saved={!dirty} formId="modul" onCancel={() => setDraft(saved)} />
        }
      >
        <form
          id="modul"
          aria-label={en ? "Edit module" : "Modul szerkesztése"}
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(draft);
          }}
        >
          <FormSection title={en ? "Basics" : "Alapadatok"}>
            <FieldRow>
              <Field label={en ? "Name" : "Név"}>
                <Input
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                />
              </Field>
              <Field label={en ? "Grade" : "Évfolyam"}>
                <Select
                  value={draft.grade}
                  onChange={(e) => setDraft({ ...draft, grade: e.target.value })}
                >
                  <option value="9">{en ? "9" : "9."}</option>
                  <option value="10">{en ? "10" : "10."}</option>
                </Select>
              </Field>
            </FieldRow>
            <Field label={en ? "Description" : "Leírás"} optional>
              <Textarea
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
          </FormSection>
        </form>
      </AdminFormPage>
    </main>
  );
}
