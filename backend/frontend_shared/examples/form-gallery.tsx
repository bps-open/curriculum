import { useState } from "react";
import { ChevronDown, ExternalLink, ListOrdered, Trash2 } from "lucide-react";
import {
  AdminFormPage,
  AdminPageHeader,
  Button,
  Checkbox,
  CheckboxField,
  DateTimeField,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  FieldGroup,
  FieldRow,
  FormSection,
  HistoryList,
  ImageUpload,
  Input,
  ReadOnlyField,
  SaveBar,
  SearchSelect,
  Select,
  StatusBadge,
  Textarea,
} from "../src";

const initial = {
  name: "Szülői fórum: Mit adott nekünk a BPS?",
  type: "parent_forum",
  description:
    "Szülők és gyerekek mesélnek arról, mit adott nekik az első év a közösségben.",
  start: "2026-11-19T18:00",
  end: "2026-11-19T19:30",
  online: "online",
  capacity: "",
  active: true,
  published: true,
  closed: false,
  template: "1" as string | null,
  focus: { x: 50, y: 40 },
  alt: "Szülők és gyerekek beszélgetnek egy körben.",
};

/** The admin form page pattern (AdminFormPage) with test data. */
export function FormGallery() {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const set = (change: Partial<typeof initial>) => setDraft({ ...draft, ...change });
  const endError =
    draft.end && draft.end < draft.start ? "A befejezés a kezdés után legyen." : undefined;
  return (
    <main data-density="admin" className="flex min-h-dvh flex-col px-[var(--screen-padding)] pt-6">
      <AdminFormPage
        header={
          <AdminPageHeader
            eyebrow="Esemény"
            title={saved.name}
            status={<StatusBadge tone="success">Aktív</StatusBadge>}
            actions={
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">
                    További <ChevronDown aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent>
                  <DropdownMenuItem>
                    <ListOrdered aria-hidden /> Program szerkesztése
                  </DropdownMenuItem>
                  <DropdownMenuItem external>
                    <ExternalLink aria-hidden /> Nyilvános oldal
                  </DropdownMenuItem>
                  <DropdownMenuItem>Szervezés átadása…</DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive>
                    <Trash2 aria-hidden /> Törlés…
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            }
          />
        }
        aside={
          <>
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">Visszaigazolás előnézete</h2>
              <ReadOnlyField
                label="Sablon szövege"
                value={
                  <>
                    <p>Köszönjük a jelentkezésedet!</p>
                    <p>A csatlakozási linket az esemény előtt e-mailben elküldjük.</p>
                  </>
                }
                help="Az egyedi szöveg az eseményhez tartozik; a közös sablon szövegét nem módosítja."
              />
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">Előzmények</h2>
              <HistoryList
                entries={[
                  { id: 1, title: "Szöveg módosítva", meta: "Test Dóra · 2026. október 28., 14:12" },
                  { id: 2, title: "Esemény létrehozva", meta: "Test Anna · 2026. október 12., 09:40" },
                ]}
              />
            </section>
          </>
        }
        saveBar={
          <SaveBar
            dirty={dirty}
            saving={saving}
            saved={!dirty}
            formId="gallery-form"
            onCancel={() => setDraft(saved)}
          />
        }
      >
        <form
          id="gallery-form"
          aria-label="Esemény szerkesztése"
          onSubmit={(event) => {
            event.preventDefault();
            setSaving(true);
            window.setTimeout(() => {
              setSaved(draft);
              setSaving(false);
            }, 400);
          }}
        >
          <fieldset disabled={saving} className="contents">
            <FormSection title="Név és leírás">
              <Field label="Név">
                <Input value={draft.name} onChange={(e) => set({ name: e.target.value })} />
              </Field>
              <FieldRow>
                <Field label="Esemény típusa">
                  <Select value={draft.type} onChange={(e) => set({ type: e.target.value })}>
                    <option value="open_day">Nyílt nap</option>
                    <option value="parent_forum">Szülői fórum</option>
                  </Select>
                </Field>
                <Field label="Ki tölti ki az űrlapot?">
                  <Select defaultValue="parent">
                    <option value="parent">A szülő</option>
                    <option value="self">A jelentkező maga</option>
                  </Select>
                </Field>
              </FieldRow>
              <Field label="Leírás" optional>
                <Textarea
                  value={draft.description}
                  onChange={(e) => set({ description: e.target.value })}
                />
              </Field>
            </FormSection>
            <FormSection title="Borítókép">
              <ImageUpload
                src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 9'%3E%3Cdefs%3E%3ClinearGradient id='g' x2='1' y2='1'%3E%3Cstop stop-color='%23e8e8e8'/%3E%3Cstop offset='1' stop-color='%23adadad'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='9' fill='url(%23g)'/%3E%3C/svg%3E"
                fileName="test-forum.jpg"
                focus={draft.focus}
                onFocusChange={(focus) => set({ focus })}
                alt={draft.alt}
                onAltChange={(alt) => set({ alt })}
                onSelectFile={() => {}}
                onRemove={() => {}}
                help="JPEG, PNG vagy WebP, legfeljebb 5 MB. A képet nyilvánosan használhatjuk."
              />
            </FormSection>
            <FormSection title="Időpont és helyszín">
              <FieldRow className="md:grid-cols-[240px_240px]">
                <Field label="Kezdés">
                  <DateTimeField value={draft.start} onChange={(start) => set({ start })} />
                </Field>
                <Field label="Befejezés" error={endError}>
                  <DateTimeField value={draft.end} onChange={(end) => set({ end })} />
                </Field>
              </FieldRow>
              <Field
                label="Részvétel módja"
                help="A csatlakozási tudnivalókat a leírásban vagy a visszaigazoló szövegben add meg."
              >
                <Select value={draft.online} onChange={(e) => set({ online: e.target.value })}>
                  <option value="onsite">Személyesen</option>
                  <option value="online">Online</option>
                </Select>
              </Field>
            </FormSection>
            <FormSection title="Jelentkezés">
              <Field label="Létszámkorlát" optional>
                <Input
                  inputMode="numeric"
                  className="tabular-nums md:max-w-40"
                  placeholder="Nincs korlát"
                  value={draft.capacity}
                  onChange={(e) => set({ capacity: e.target.value })}
                />
              </Field>
              <FieldGroup legend="Láthatóság és jelentkezés">
                <CheckboxField label="Aktív">
                  <Checkbox checked={draft.active} onCheckedChange={(v) => set({ active: v === true })} />
                </CheckboxField>
                <CheckboxField label="Megjelenik a nyilvános listában">
                  <Checkbox
                    checked={draft.published}
                    onCheckedChange={(v) => set({ published: v === true })}
                  />
                </CheckboxField>
                <CheckboxField label="Jelentkezés kézzel lezárva">
                  <Checkbox checked={draft.closed} onCheckedChange={(v) => set({ closed: v === true })} />
                </CheckboxField>
              </FieldGroup>
            </FormSection>
            <FormSection title="Levelek és értesítések">
              <SearchSelect
                label="Visszaigazolási sablon"
                value={draft.template}
                onValueChange={(template) => set({ template })}
                options={[
                  { value: "1", label: "Online szülői fórum" },
                  { value: "2", label: "Jelenléti nyílt nap" },
                ]}
              />
            </FormSection>
          </fieldset>
        </form>
      </AdminFormPage>
    </main>
  );
}
