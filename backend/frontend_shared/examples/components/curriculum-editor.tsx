import { useRef, useState } from "react";
import { BookOpen, CheckCircle2, CircleDashed } from "lucide-react";
import {
  useLabels,
  ActionDialog,
  AdminPageHeader,
  AppFrame,
  Button,
  Field,
  FormSection,
  ListEditor,
  PrimaryNavigation,
  PublishBar,
  PublishBarSlot,
  StatusBadge,
  Textarea,
  useAutosave,
  type ListEditorEntry,
  type ListEditorItem,
} from "../../src";

type Draft = { description: string; goals: ListEditorEntry<ListEditorItem>[] };

export default function CurriculumEditorExample() {
  const en = useLabels().language === "en";
  const counter = useRef(0);
  const [draft, setDraft] = useState<Draft>({
    description: "",
    goals: [{ id: "a", title: en ? "Name at least five emotions" : "Megnevez legalább öt érzelmet" }],
  });
  const [published, setPublished] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [checked, setChecked] = useState(false);
  const description = useRef<HTMLTextAreaElement>(null);
  const goals = useRef<HTMLDivElement>(null);
  const { status, savedAt, flush } = useAutosave({
    value: draft,
    // A real application sends the draft to its server here.
    save: () => new Promise<void>((resolve) => setTimeout(resolve, 600)),
  });
  const changed = JSON.stringify(draft) !== published;

  const count = draft.goals.filter(({ title }) => title?.trim()).length;
  const conditions = [
    {
      done: draft.description.trim().length >= 20,
      text: en ? "A description of at least one sentence" : "Legalább egymondatos leírás",
      go: () => description.current?.focus(),
    },
    {
      done: count >= 2,
      text: en ? "At least two learning goals" : "Legalább két tanulási cél",
      go: () => goals.current?.querySelector<HTMLButtonElement>("[data-add]")?.focus(),
    },
  ];
  const left = conditions.filter(({ done }) => !done);

  return (
    <AppFrame
      layout="workspace"
      density="admin"
      className="grid-cols-1"
      primaryNavigation={null}
      header={
        <>
          <span className="flex min-w-0 items-center gap-2">
            <BookOpen aria-hidden className="size-4 shrink-0" />
            <span className="truncate">
              {en ? "Example programme" : "Test tanterv"}
              <span className="hidden sm:inline"> / {en ? "Emotions" : "Érzelmek"}</span>
            </span>
          </span>
          <PublishBarSlot />
        </>
      }
    >
      <PublishBar
        state={status === "saved" ? (changed ? "draft" : "published") : status}
        savedAt={savedAt}
        hasPublished={published !== null}
        onPublish={async () => {
          if (left.length) {
            setChecked(true);
            left[0].go();
          } else if (await flush()) setConfirming(true);
        }}
      />
      <div className="flex max-w-3xl flex-col gap-6">
        <AdminPageHeader
          eyebrow={en ? "Module" : "Modul"}
          title={en ? "Example Emotions" : "Test Érzelmek"}
          status={
            published === null ? (
              <StatusBadge tone="default">{en ? "Draft" : "Piszkozat"}</StatusBadge>
            ) : changed ? (
              <StatusBadge tone="warning">{en ? "Unpublished changes" : "Közzé nem tett módosítások"}</StatusBadge>
            ) : (
              <StatusBadge tone="success">{en ? "Published" : "Közzétéve"}</StatusBadge>
            )
          }
        />
        <section className="flex flex-col gap-2" aria-label={en ? "Before publishing" : "Közzététel előtt"}>
          <h2 className="text-sm font-semibold">
            {left.length
              ? en ? `${left.length} things left before publishing` : `Közzététel előtt még ${left.length} teendő`
              : en ? "Ready to publish" : "Közzétehető"}
          </h2>
          <ul className="flex flex-col divide-y border-y">
            {conditions.map(({ done, text, go }) => (
              <li key={text} className="flex min-h-[var(--row-h)] items-center gap-2 text-sm">
                {done ? (
                  <CheckCircle2 aria-hidden className="size-4 shrink-0 text-success" />
                ) : (
                  <CircleDashed aria-hidden className="size-4 shrink-0" />
                )}
                <span className="flex-1">
                  {text}
                  <span className="sr-only">: {done ? (en ? "done" : "kész") : en ? "missing" : "hiányzik"}</span>
                </span>
                {!done && (
                  <Button variant="link" size="xs" onClick={go}>
                    {en ? "Go there" : "Odaugrom"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </section>
        <form onSubmit={(event) => event.preventDefault()} className="flex flex-col gap-6">
          <FormSection title={en ? "What is it about?" : "Miről szól?"}>
            <Field
              label={en ? "Description" : "Leírás"}
              help={en ? "One or two sentences for the mentors." : "Egy-két mondat a mentoroknak."}
              error={
                checked && !conditions[0].done && (en ? "Write at least one sentence." : "Írj legalább egy mondatot.")
              }
            >
              <Textarea
                ref={description}
                rows={3}
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </Field>
          </FormSection>
          <FormSection title={en ? "Learning goals" : "Tanulási célok"}>
            <div ref={goals}>
              <ListEditor
                label={en ? "Learning goals" : "Tanulási célok"}
                value={draft.goals}
                onChange={(next) => setDraft({ ...draft, goals: next })}
                addLabel={en ? "New goal" : "Új cél"}
                createItem={() => ({ id: `new-${++counter.current}`, title: "" })}
              />
            </div>
          </FormSection>
        </form>
      </div>
      <ActionDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={en ? "Publish the module?" : "Közzéteszed a modult?"}
        description={en ? "Every mentor will see it." : "Minden mentor látni fogja."}
        confirmLabel={en ? "Publish" : "Közzététel"}
        onConfirm={() => {
          setPublished(JSON.stringify(draft));
          setConfirming(false);
        }}
      >
        {null}
      </ActionDialog>
    </AppFrame>
  );
}
