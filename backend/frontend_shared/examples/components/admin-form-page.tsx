import { useState } from "react";
import {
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

const initial = { name: "Test Érzelmek", grade: "9", description: "" };

export default function AdminFormPageExample() {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  return (
    <main className="flex min-h-dvh flex-col px-[var(--screen-padding)] pt-6">
      <AdminFormPage
        header={<AdminPageHeader eyebrow="Modul" title={saved.name} />}
        aside={
          <HistoryList entries={[{ id: 1, title: "Modul létrehozva", meta: "Test Dóra · 2026. december 10." }]} />
        }
        saveBar={<SaveBar dirty={dirty} saved={!dirty} formId="modul" onCancel={() => setDraft(saved)} />}
      >
        <form
          id="modul"
          aria-label="Modul szerkesztése"
          onSubmit={(event) => {
            event.preventDefault();
            setSaved(draft);
          }}
        >
          <FormSection title="Alapadatok">
            <FieldRow>
              <Field label="Név">
                <Input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
              </Field>
              <Field label="Évfolyam">
                <Select value={draft.grade} onChange={(e) => setDraft({ ...draft, grade: e.target.value })}>
                  <option value="9">9.</option>
                  <option value="10">10.</option>
                </Select>
              </Field>
            </FieldRow>
            <Field label="Leírás" optional>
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
