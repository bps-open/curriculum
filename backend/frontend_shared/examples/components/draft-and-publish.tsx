import { useRef, useState } from "react";
import {
  ActionDialog,
  AdminFormPage,
  AdminPageHeader,
  AppFrame,
  Button,
  Field,
  FormSection,
  HistoryList,
  Input,
  PublishBar,
  SaveStatus,
  SaveStatusSlot,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  StatusBadge,
  Textarea,
  useAutosave,
  useDensity,
  useLabels,
  type HistoryEntry,
} from "../../src";

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function texts(en: boolean) {
  return en
    ? {
        programme: "Example programme", module: "Module", form: "Edit module", basics: "Basics", name: "Name", description: "Description",
        history: "History", demo: "Try it out", nextSave: "The next save", ok: "Succeeds", fail: "Fails", conflict: "Conflicts",
        initial: { name: "Example Emotions", description: "We name what we feel." },
        other: { name: "Example Emotions", description: "Changed by Demo Anna." },
        created: "Published", who: "Demo Dora", internal: "Internal", public: "Public", audience: "Audience",
        draft: "Draft", changed: "Unpublished changes", published: "Published",
        publish: "Publish", publishHelp: "Readers will see the current draft.",
        changeAudience: "Change audience", audienceHelp: "The published content stays the same.",
        discard: "Discard draft", discardHelp: "The page returns to the published version. This cannot be undone.",
        unpublish: "Unpublish", unpublishHelp: "Readers will no longer see this page. The draft stays.",
        preview: "Preview", previewHelp: "This is what readers would see.",
        conflictText: "Demo Anna has changed this module. Which version should we keep?", mine: "Keep mine", theirs: "Load the other",
      }
    : {
        programme: "Test tanterv", module: "Modul", form: "Modul szerkesztése", basics: "Alapadatok", name: "Név", description: "Leírás",
        history: "Előzmények", demo: "Kipróbálás", nextSave: "A következő mentés", ok: "Sikerül", fail: "Nem sikerül", conflict: "Ütközik",
        initial: { name: "Test Érzelmek", description: "Megnevezzük, amit érzünk." },
        other: { name: "Test Érzelmek", description: "Test Anna átírta." },
        created: "Közzétéve", who: "Test Dóra", internal: "Belső", public: "Nyilvános", audience: "Közönség",
        draft: "Piszkozat", changed: "Közzé nem tett módosítások", published: "Közzétéve",
        publish: "Közzététel", publishHelp: "Az olvasók a mostani piszkozatot fogják látni.",
        changeAudience: "Közönség módosítása", audienceHelp: "A közzétett tartalom nem változik.",
        discard: "Piszkozat elvetése", discardHelp: "Az oldal visszaáll a közzétett változatra. Ezt nem lehet visszavonni.",
        unpublish: "Közzététel visszavonása", unpublishHelp: "Az olvasók többé nem látják ezt az oldalt. A piszkozat megmarad.",
        preview: "Előnézet", previewHelp: "Ezt látnák az olvasók.",
        conflictText: "Test Anna közben módosította ezt a modult. Melyik változat maradjon?", mine: "Az enyém maradjon", theirs: "A másikat töltsd be",
      };
}

export default function DraftAndPublishExample() {
  const t = texts(useLabels().language === "en");
  const [draft, setDraft] = useState(t.initial);
  const [published, setPublished] = useState<typeof draft | null>(t.initial);
  const [audience, setAudience] = useState(t.internal);
  const [nextAudience, setNextAudience] = useState(audience);
  const [dialog, setDialog] = useState<"publish" | "audience" | "discard" | "unpublish" | "preview" | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([{ id: 1, title: `${t.created} · ${t.internal}`, meta: t.who }]);
  const [nextSave, setNextSave] = useState("ok");
  const [opened] = useState(() => new Date(Date.now() - 3 * 60_000));
  // What the pretend server holds; a real application sends the draft to its API.
  const stored = useRef(draft);

  const { status, savedAt, flush, markSaved } = useAutosave({
    value: draft,
    // From the server: the page knows when it was last saved before any typing.
    savedAt: opened,
    save: async (value) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      if (nextSave !== "ok") {
        setNextSave("ok");
        throw new Error(nextSave);
      }
      stored.current = value;
    },
    isConflict: (error) => error instanceof Error && error.message === "conflict",
  });
  const changed = !same(draft, published);
  const state = status === "saved" ? (changed ? "draft" : "published") : status;

  const log = (title: string) =>
    setHistory((entries) => [{ id: entries.length + 1, title, meta: t.who }, ...entries]);
  // Nothing opens over text that is not on the server yet.
  const openSaved = async (next: "publish" | "preview") => {
    if (!(await flush())) return;
    setNextAudience(audience);
    setDialog(next);
  };
  const actions = {
    publish: { title: t.publish, help: t.publishHelp, run: () => {
      setPublished(stored.current);
      setAudience(nextAudience);
      log(`${t.published} · ${nextAudience}`);
    } },
    audience: { title: t.changeAudience, help: t.audienceHelp, run: () => {
      setAudience(nextAudience);
      log(`${t.audience}: ${nextAudience}`);
    } },
    discard: { title: t.discard, help: t.discardHelp, run: () => {
      if (!published) return;
      stored.current = published;
      setDraft(published);
      markSaved(published);
      log(t.discard);
    } },
    unpublish: { title: t.unpublish, help: t.unpublishHelp, run: () => {
      setPublished(null);
      log(t.unpublish);
    } },
  };
  const action = dialog && dialog !== "preview" ? actions[dialog] : null;
  const keep = (value: typeof draft) => {
    stored.current = t.other;
    setDraft(value);
    markSaved(t.other);
  };

  return (
    <AppFrame
      layout="workspace"
      // A real application has its navigation here.
      primaryNavigation={null}
      className="grid-cols-1"
      density={useDensity()}
      contentClassName="flex flex-col px-[var(--screen-padding)] pb-0 md:[--screen-padding:28px]"
      header={
        <>
          <span className="min-w-0 truncate">{t.programme} / {t.module}</span>
          <SaveStatusSlot />
        </>
      }
    >
      <SaveStatus status={status} savedAt={savedAt} />
      <AdminFormPage
        className="flex-1"
        header={
          <AdminPageHeader
            eyebrow={t.module}
            title={draft.name}
            status={
              !published ? (
                <StatusBadge tone="default">{t.draft}</StatusBadge>
              ) : (
                <>
                  <StatusBadge tone="success">{t.published} · {audience}</StatusBadge>
                  {changed && <StatusBadge tone="warning">{t.changed}</StatusBadge>}
                </>
              )
            }
          />
        }
        aside={
          <>
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">{t.history}</h2>
              <HistoryList entries={history} />
            </section>
            <section className="flex flex-col gap-3">
              <h2 className="text-sm font-semibold">{t.demo}</h2>
              <Field label={t.nextSave}>
                <Select value={nextSave} onChange={(event) => setNextSave(event.target.value)}>
                  <option value="ok">{t.ok}</option>
                  <option value="fail">{t.fail}</option>
                  <option value="conflict">{t.conflict}</option>
                </Select>
              </Field>
            </section>
          </>
        }
        saveBar={
          <PublishBar
            state={state}
            hasPublished={published !== null}
            message={
              state === "paused" && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="mr-auto">{t.conflictText}</span>
                  <Button type="button" variant="outline" size="xs" onClick={() => keep(draft)}>{t.mine}</Button>
                  <Button type="button" variant="outline" size="xs" onClick={() => keep(t.other)}>{t.theirs}</Button>
                </div>
              )
            }
            onPublish={() => void openSaved("publish")}
            onPreview={() => void openSaved("preview")}
            onDiscard={async () => {
              // No save may still be running when the draft goes away.
              await flush();
              setDialog("discard");
            }}
            onChangeAudience={() => {
              setNextAudience(audience);
              setDialog("audience");
            }}
            onUnpublish={() => setDialog("unpublish")}
          />
        }
      >
        <form
          aria-label={t.form}
          onSubmit={(event) => {
            event.preventDefault();
            void flush();
          }}
        >
          <FormSection title={t.basics}>
            <Field label={t.name}>
              <Input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} />
            </Field>
            <Field label={t.description}>
              <Textarea
                value={draft.description}
                onChange={(event) => setDraft({ ...draft, description: event.target.value })}
              />
            </Field>
          </FormSection>
        </form>
      </AdminFormPage>
      {action && (
        <ActionDialog
          open
          onOpenChange={() => setDialog(null)}
          title={action.title}
          description={action.help}
          confirmLabel={action.title}
          variant={dialog === "discard" || dialog === "unpublish" ? "destructive" : "default"}
          onConfirm={() => {
            action.run();
            setDialog(null);
          }}
        >
          {(dialog === "publish" || dialog === "audience") && (
            <Field label={t.audience}>
              <Select value={nextAudience} onChange={(event) => setNextAudience(event.target.value)}>
                <option>{t.internal}</option>
                <option>{t.public}</option>
              </Select>
            </Field>
          )}
        </ActionDialog>
      )}
      <Sheet open={dialog === "preview"} onOpenChange={() => setDialog(null)}>
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t.preview}: {draft.name}</SheetTitle>
            <SheetDescription>{t.previewHelp}</SheetDescription>
          </SheetHeader>
          <SheetBody>{draft.description}</SheetBody>
        </SheetContent>
      </Sheet>
    </AppFrame>
  );
}
