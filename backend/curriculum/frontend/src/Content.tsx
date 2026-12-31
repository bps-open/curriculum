import { isHtml, toolDocument, ResourceLinks, ToolHtml } from "./ToolContent";
import {
  AdminFormPage,
  AdminPageHeader,
  Button,
  Field,
  Input,
  PublishBar,
  Select,
  Textarea,
  useAutosave,
} from "@bps/ui/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Markdown from "./ScopedMarkdown";
import { Plus } from "lucide-react";
import {
  ApiError,
  atLatest,
  type Envelope,
  read,
  reportPresence,
  write,
} from "./api";
import {
  type Choice,
  fieldLabel,
  FormattedTextContext,
  SchemaField,
} from "./SchemaForm";
import {
  contentHref,
  kinds,
  mergeFields,
  outcomeKinds,
  slugify,
  strandLevelNames,
  wikiLinks,
} from "./model";
import { base, guardNavigation, navigate } from "./router";
import { Provenance } from "./OriginLabels";
import { idle, ModuleEditor, type EditorState } from "./ModuleEditor";
import { EntityFields } from "./EntityFields";
import { strandLevel } from "./CurriculumTree";
import { StrandEditor } from "./StrandEditor";
import { ChapterList } from "./OutcomeChapter";
import { incompleteGoals } from "./stage-goals";
import type { Document } from "./workflow-model";
import { RubricTable, rubricKeys } from "./RubricTable";
import {
  CurriculumImagePreviews,
  curriculumImagePath,
} from "./CurriculumImages";
import { useDraftHistory } from "./useDraftHistory";
import {
  changedReferences,
  HistoryPanel,
  PublicationBadge,
  PublishDialog,
  useRevisionStates,
  WithdrawDialog,
} from "./Publication";

/** Texts every reader view, the EQ table and the PDF render as Markdown. */
const formattedFields: Record<string, string[]> = {
  strand: ["body"],
  programme: ["summary", "body"],
  tool: ["body"],
  unit: ["body", "description"],
  lesson: ["body", "brief", "learningSituation", "description", "homework"],
};
/** Current titles for links written without their own label. */
export const LinkTitleContext = createContext<
  ((ref: string) => string | undefined) | undefined
>(undefined);
export const LinkHrefContext = createContext<
  ((ref: string) => string) | undefined
>(undefined);

type EditorProps = {
  code: string;
  kind: string;
  slug: string;
  editing: boolean;
  schema: any;
  choices: Choice[];
  stages: string[];
  revision: number;
  close: () => void;
  backLabel?: string;
  embedded?: boolean;
  /** The whole curriculum; strands are edited in its tree. */
  doc?: Document;
  onStateChange?: (state: EditorState) => void;
};
/** Preserve the legacy marker in migrated drafts until explicit publication. */
export const draftFlag = "x-bps-draft";
export function Content({
  code,
  kind,
  slug,
  editing,
  schema,
  choices,
  stages,
  close,
  backLabel,
  embedded,
  doc,
  onStateChange,
}: EditorProps) {
  const query = useQuery({
    queryKey: ["curriculum", code, "entity", kind, slug, editing],
    queryFn: () =>
      read<
        Envelope<{ entity: any; backlinks: Choice[] }>
      >(code + "/entities/" + kind + "/" + slug + "/", editing),
  });
  if (query.isPending) return <p role="status">A tartalom betöltése…</p>;
  if (!query.data) return <p role="alert">{query.error?.message}</p>;
  return (
    <>
      {query.error && (
        <p role="alert">
          A háttérben futó frissítés nem sikerült: {query.error.message} A
          megnyitott adatlap megmaradt.
        </p>
      )}
      <EntityDocument
        key={kind + "/" + slug}
        initial={toolDocument(query.data.data.entity)}
        revision={query.data.revision}
        code={code}
        editing={editing}
        schema={schema}
        choices={choices}
        stages={stages}
        close={close}
        backLabel={backLabel}
        backlinks={query.data.data.backlinks}
        embedded={embedded}
        doc={doc}
        onStateChange={onStateChange}
      />
    </>
  );
}
/** Raised inside a save: the same field changed elsewhere, so the editor decides. */
export class SaveConflict extends Error {}
export const isSaveConflict = (error: unknown) => error instanceof SaveConflict;
/** Colleagues see "most módosítja" this long after the last change. */
const EDITING_MS = 30_000;
/** Reading the whole curriculum again costs far more than saving one item. */
const REFRESH_MS = 10_000;

/** After a save: publication states at once, everything else in a quiet moment. */
export function useSavedRefresh(code: string) {
  const client = useQueryClient();
  const timer = useRef<number>(undefined);
  const refresh = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    return client.invalidateQueries({ queryKey: ["curriculum", code] });
  }, [client, code]);
  useEffect(
    () => () => {
      if (timer.current !== undefined) void refresh();
    },
    [refresh],
  );
  return useCallback(() => {
    void client.invalidateQueries({
      queryKey: ["curriculum", code, "revisions"],
    });
    void client.invalidateQueries({
      queryKey: ["curriculum", code],
      refetchType: "none",
    });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => void refresh(), REFRESH_MS);
  }, [client, code, refresh]);
}

function EntityDocument({
  initial,
  revision: initialRevision,
  code,
  editing,
  schema,
  choices,
  stages,
  close,
  backLabel = "Vissza a térképhez",
  backlinks,
  embedded = false,
  doc,
  onStateChange,
}: {
  initial: any;
  revision: number;
  code: string;
  editing: boolean;
  schema: any;
  choices: Choice[];
  stages: string[];
  close: () => void;
  backLabel?: string;
  backlinks: Choice[];
  embedded?: boolean;
  doc?: Document;
  onStateChange?: (state: EditorState) => void;
}) {
  const history = useDraftHistory(initial);
  const draft = history.value;
  const setDraft = history.change;
  const reference = `${draft.type}/${draft.id}`;
  const states = useRevisionStates(code, editing);
  const publication = states.data?.data[reference];
  const [dialog, setDialog] = useState<
    "publish" | "audience" | "discard" | "unpublish"
  >();
  const [original, setOriginal] = useState(initial);
  // A module is published together with its lessons.
  const candidates = [
    { reference, name: draft.name },
    ...(draft.type === "unit"
      ? [
          ...new Set<string>(
            (draft.lessons ?? []).filter(
              (slot: unknown) => typeof slot === "string",
            ),
          ),
        ].map((id) => ({
          reference: `lesson/${id}`,
          name:
            choices.find((c) => c.reference === `lesson/${id}`)?.name ?? id,
        }))
      : []),
  ];
  const changed = changedReferences(states.data?.data, candidates);
  const previewParams = new URLSearchParams(window.location.search);
  previewParams.delete("view");
  previewParams.delete("editing");
  previewParams.set("scope", "preview");
  const [revision, setRevision] = useState(initialRevision);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | Error>();
  const [message, setMessage] = useState("");
  const [removed, setRemoved] = useState<string[]>([]);
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [remote, setRemote] = useState<any>();
  const client = useQueryClient();
  const [moduleActive, setModuleActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  // Saving does not block typing: a disabled field would lose the cursor.
  const blocked = uploading || busy || moduleActive || dialog !== undefined;
  // An opened goal is not part of the draft until it is finished.
  const [goalOpen, setGoalOpen] = useState(false);
  const defs = schema?.$defs ?? {};
  const properties =
    defs[draft.type.charAt(0).toUpperCase() + draft.type.slice(1)]
      ?.properties ?? {};
  const [notice, setNotice] = useState("");
  const path = code + "/entities/" + draft.type + "/" + draft.id + "/";
  // An answer from the server may arrive after more typing; it must meet the latest text.
  const latest = useRef({ draft, blocked });
  useEffect(() => {
    latest.current = { draft, blocked };
  });
  // The next save may start before React renders the result of this one.
  const server = useRef({ value: initial, revision: initialRevision });
  function settle(value: any, at: number) {
    server.current = { value, revision: at };
    setOriginal(value);
    setRevision(at);
  }
  const openConflicts = conflicts.filter(
    (key) => JSON.stringify(draft[key]) !== JSON.stringify(remote?.[key]),
  );
  const incomplete =
    draft.type === "strand" && JSON.stringify(draft) !== JSON.stringify(original)
      ? incompleteGoals(draft)
      : [];
  const pauseReason = openConflicts.length
    ? "Ugyanazt más is módosította. Válassz fent a két változat közül, utána folytatjuk a mentést."
    : goalOpen
      ? "Fejezd be a megnyitott célt, utána folytatjuk a mentést."
      : incomplete.length
        ? "Van cél szöveg nélkül. Egészítsd ki, utána folytatjuk a mentést: " +
          incomplete.map((goal) => goal.text.trim() || "új cél").join(" · ")
        : uploading
          ? "A feltöltés végén folytatjuk a mentést."
          : "";
  const { status, savedAt, dirty, flush, markSaved } = useAutosave({
    value: draft,
    save,
    savedAt: publication?.saved_at,
    isConflict: isSaveConflict,
    paused: !!pauseReason,
  });
  const leaving = useDirty(dirty || uploading || goalOpen);
  const refreshLater = useSavedRefresh(code);
  // The conflict is over once no field differs, whoever's text was kept.
  const inConflict = openConflicts.length > 0;
  useEffect(() => {
    if (inConflict) return;
    setConflicts((old) => (old.length ? [] : old));
    markSaved(server.current.value);
  }, [inConflict, markSaved]);
  const editedAt = useRef(0);
  const firstDraft = useRef(draft);
  useEffect(() => {
    if (draft !== firstDraft.current && dirty) editedAt.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of the text counts
  }, [draft]);
  const presence = useQuery({
    queryKey: ["curriculum-presence", path],
    queryFn: () =>
      reportPresence(
        path,
        dirty || Date.now() - editedAt.current < EDITING_MS,
      ),
    enabled: editing,
    retry: false,
    gcTime: 0,
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
  });
  const seen = presence.data;
  /** Puts the local changes on top of a newer saved version. */
  function rebase(
    next: Envelope<{ entity: any }>,
  ) {
    const from = server.current.value;
    const local = latest.current.draft;
    const saved = toolDocument(next.data.entity);
    const merged = mergeFields(from, local, saved);
    const arrived = Object.keys({ ...from, ...saved }).filter(
      (key) =>
        key !== "provenance" &&
        !merged.conflicts.includes(key) &&
        JSON.stringify(from[key]) !== JSON.stringify(saved[key]),
    );
    history.rebase(
      (value) => mergeFields(from, value, saved).result,
      // Undo must not bring back a text that someone else has changed since.
      (value) => {
        const step = mergeFields(from, value, saved);
        for (const key of step.conflicts) {
          if (key in saved) step.result[key] = saved[key];
          else delete step.result[key];
        }
        return step.result;
      },
    );
    // An undecided field stays undecided when yet another save arrives.
    setConflicts((old) => [...new Set([...old, ...merged.conflicts])]);
    setRemote(saved);
    settle(saved, next.revision);
    // Nothing of our own is left to save.
    if (JSON.stringify(merged.result) === JSON.stringify(saved))
      markSaved(saved);
    if (arrived.length)
      setNotice(
        "Más mentése megjelent: " +
          arrived.map((key) => fieldLabel(key, properties[key])).join(", ") +
          ".",
      );
    return merged;
  }
  useEffect(() => {
    if (!seen || blocked || seen.revision <= revision) return;
    if (seen.entity_revision <= revision) {
      // Only other items changed, so this one can be saved on the new revision.
      settle(server.current.value, seen.revision);
      return;
    }
    read<Envelope<{ entity: any }>>(path, true).then(
      (next) => {
        if (
          !latest.current.blocked &&
          next.revision > server.current.revision
        )
          rebase(next);
      },
      () => {}, // The next report tries again.
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per server answer
  }, [presence.dataUpdatedAt, blocked, revision]);
  useEffect(() => {
    onStateChange?.({ busy, flush });
  }, [busy, flush, onStateChange]);
  useEffect(() => () => onStateChange?.(idle), [onStateChange]);
  const formatted = useMemo(
    () => ({ code, fields: formattedFields[draft.type] ?? [] }),
    [code, draft.type],
  );
  /** One automatic save. Rejects unless the whole value reached the server. */
  async function save(value: any) {
    const before = server.current;
    if (JSON.stringify(value) === JSON.stringify(before.value)) return;
    const gone = Object.keys(before.value).filter((key) => !(key in value));
    try {
      for (let attempt = 1; ; attempt++) {
        try {
          const result = await write(
            path,
            "PUT",
            server.current.revision,
            { entity: value },
          );
          settle(value, result.revision);
          break;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 409) || attempt === 4)
            throw e;
        }
        // Someone saved meanwhile. Different fields merge, the same one is asked.
        const merged = rebase(await read<Envelope<{ entity: any }>>(path, true));
        if (merged.conflicts.length) throw new SaveConflict();
        value = merged.result;
      }
    } catch (e) {
      if (!isSaveConflict(e)) setError(e as Error);
      throw e;
    }
    setError(undefined);
    setMessage("");
    if (gone.length) setRemoved((old) => [...new Set([...old, ...gone])]);
    // Reopening the item starts from this text, not from the first answer.
    client.setQueryData<Envelope<{ entity: any; backlinks: Choice[] }>>(
      ["curriculum", code, "entity", draft.type, draft.id, true],
      (old) =>
        old && {
          ...old,
          revision: server.current.revision,
          data: { ...old.data, entity: value },
        },
    );
    refreshLater();
  }
  /** Dialogs speak about what is on the server, so everything is saved first. */
  async function openDialog(next: NonNullable<typeof dialog>) {
    const saved = await flush();
    if (!saved && next !== "discard") return;
    await states.refetch();
    setNotice("");
    setDialog(next);
  }
  async function openPreview() {
    if (!(await flush())) return;
    leaving();
    window.location.assign(
      base(code, false) +
        reference +
        "/?" +
        previewParams.toString() +
        (embedded ? "" : window.location.hash),
    );
  }
  async function updateFromServer() {
    const current = await read<Envelope<{ entity: any }>>(path, true);
    const value = toolDocument(current.data.entity);
    history.reset(value);
    settle(value, current.revision);
    markSaved(value);
    setConflicts([]);
    setRemoved([]);
    setError(undefined);
    // The entity and revision are already current. Refresh other projections without
    // holding the publication dialog open until the entire curriculum reloads.
    void client.invalidateQueries({ queryKey: ["curriculum", code] });
  }
  async function refresh() {
    setBusy(true);
    try {
      const merged = rebase(await read<Envelope<{ entity: any }>>(path, true));
      setError(undefined);
      return merged.result;
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  function resolve(key: string, own: boolean) {
    if (!own)
      setDraft((old: any) => {
        const next = { ...old, [key]: remote[key] };
        if (!(key in remote)) delete next[key];
        return next;
      });
    setConflicts(conflicts.filter((k) => k !== key));
  }
  async function review(field: string) {
    if (!(await flush())) return;
    setBusy(true);
    try {
      await atLatest(server.current.revision, (at) =>
        write(code + "/reviews/", "POST", at, { reference, field }),
      );
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      await updateFromServer();
      setMessage("Az átnézést rögzítettük.");
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  const changedFields = [
    ...new Set([...Object.keys(original), ...Object.keys(draft)]),
  ].filter(
    (key) => JSON.stringify(original[key]) !== JSON.stringify(draft[key]),
  );
  // Still named after the automatic save, until the field is back.
  const removedFields = [...new Set([...removed, ...changedFields])].filter(
    (key) => !Object.hasOwn(draft, key),
  );
  const groupedFields = (
    <FormattedTextContext.Provider value={formatted}>
      <EntityFields
        onUploading={setUploading}
        draft={draft}
        original={original}
        defs={defs}
        properties={properties}
        choices={choices}
        doc={doc}
        stages={stages}
        blocked={blocked}
        setDraft={setDraft}
      />
    </FormattedTextContext.Provider>
  );
  const level =
    (draft.type === "strand" &&
      strandLevel(
        draft,
        choices.find((c) => c.reference === `strand/${draft.id}`)?.level,
      )) ||
    kinds[draft.type];
  const closeButton = (
    <Button type="button" variant="outline" size="sm" onClick={close}>
      {backLabel}
    </Button>
  );
  const references = (
    <>
      {!embedded && (
        <section className="section">
          <h2>Innen hivatkoznak rá</h2>
          {!backlinks.length ? (
            <p className="muted">Nincs másik elemben hivatkozás.</p>
          ) : (
            backlinks.map((link: any) => (
              <a
                className="list-row text-link"
                key={link.reference}
                href={
                  base(code, editing) +
                  (link.reference === "curriculum"
                    ? editing
                      ? "?view=metadata"
                      : ""
                    : link.reference + "/")
                }
              >
                {link.name}
              </a>
            ))
          )}
        </section>
      )}
    </>
  );
  if (!editing)
    return (
      <div className="entity-document" data-kind={draft.type}>
        <div className="page-heading">
          <div>
            <p className="eyebrow">{level}</p>
            {embedded ? <h3>{draft.name}</h3> : <h1>{draft.name}</h1>}
          </div>
          {closeButton}
        </div>
        <Provenance entity={original} />
        <ReadEntity entity={initial} code={code} />
        {references}
      </div>
    );
  const notices = [
    message,
    removedFields.length > 0 &&
      `Eltávolítva: ${removedFields
        .map((key) => fieldLabel(key, properties[key]))
        .join(", ")}`,
    notice,
    seen?.editors
      .map(
        ({ name, dirty }) =>
          name + (dirty ? " most módosítja" : " is megnyitotta"),
      )
      .join(" · "),
    states.error &&
      `A közzétételi állapot nem tölthető be: ${states.error.message}`,
  ].filter(Boolean);
  const live = !!publication?.live;
  const bar = (
    <PublishBar
      label={embedded ? "Foglalkozás mentése" : "Adatlap mentése"}
      state={
        status !== "saved"
          ? status
          : live && !changed.length
            ? "published"
            : "draft"
      }
      savedAt={savedAt}
      hasPublished={publication?.live}
      // The breadcrumb names the page, not the lesson opened in it.
      item={embedded && draft.name}
      message={
        status === "failed"
          ? `A mentést nem sikerült visszaigazolni: ${error?.message ?? ""} A módosításaid megmaradtak, újra próbáljuk.`
          : pauseReason || undefined
      }
      notice={
        notices.length > 0 &&
        notices.map((text, index) => <p key={index}>{text}</p>)
      }
      onPublish={() => void openDialog("publish")}
      onPreview={() => void openPreview()}
      onDiscard={
        live && publication?.has_unpublished_changes
          ? () => void openDialog("discard")
          : undefined
      }
      onChangeAudience={() => void openDialog("audience")}
      onUnpublish={live ? () => void openDialog("unpublish") : undefined}
      onUndo={() => {
        history.undo();
        setMessage("");
      }}
      canUndo={!blocked && !goalOpen && history.canUndo}
      onRedo={() => {
        history.redo();
        setMessage("");
      }}
      canRedo={!blocked && !goalOpen && history.canRedo}
    />
  );
  const versions = (
    <HistoryPanel
      code={code}
      reference={reference}
      disabled={blocked}
      beforeOpen={flush}
      onUpdated={updateFromServer}
    />
  );
  const dialogs = (dialog === "publish" || dialog === "audience") ? (
    <PublishDialog
      code={code}
      main={reference}
      title={dialog === "audience" ? "Közönség módosítása" : undefined}
      initial={
        dialog === "publish" && changed.length ? changed : [reference]
      }
      candidates={dialog === "audience" ? candidates.slice(0, 1) : candidates}
      close={() => setDialog(undefined)}
      done={async () => {
        await updateFromServer();
        setMessage("Közzétéve.");
      }}
    />
  ) : dialog ? (
    <WithdrawDialog
      code={code}
      action={dialog}
      items={candidates.slice(0, 1)}
      close={() => setDialog(undefined)}
      done={async () => {
        await updateFromServer();
        setMessage(
          dialog === "discard" ? "Piszkozat elvetve." : "Közzététel visszavonva.",
        );
      }}
    />
  ) : null;
  const fields = (
    <>
      {openConflicts.map((key) => (
        <section className="conflict" key={key}>
          <h3>{fieldLabel(key, properties[key])}: mindketten módosítottátok</h3>
          <div className="comparison">
            <div>
              <h4>A saját változatod</h4>
              <pre>
                {typeof draft[key] === "string"
                  ? draft[key]
                  : JSON.stringify(draft[key], null, 2)}
              </pre>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => resolve(key, true)}
              >
                Ezt tartom meg
              </Button>
            </div>
            <div>
              <h4>A közben mentett változat</h4>
              <pre>
                {typeof remote[key] === "string"
                  ? remote[key]
                  : JSON.stringify(remote[key], null, 2)}
              </pre>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={() => resolve(key, false)}
              >
                Ezt veszem át
              </Button>
            </div>
          </div>
        </section>
      ))}
      <Provenance entity={original} />
      {embedded &&
        backlinks.filter((link) => link.reference.startsWith("unit/")).length >
          1 && (
          <p className="muted text-sm">
            Több modul is használja ezt a foglalkozást. A módosítás mindegyikben
            megjelenhet közzétételkor.
          </p>
        )}
          {draft.type === "unit" ? (
            <ModuleEditor
              unit={draft}
              flush={flush}
              disabled={busy}
              choices={choices}
              onChange={setDraft}
              onActiveChange={setModuleActive}
              reload={async () => {
                const value = await refresh();
                if (!value)
                  throw new Error(
                    "A modul frissítése nem sikerült. Próbáld újra.",
                  );
                return value;
              }}
              form={groupedFields}
              renderLesson={(id, closeLesson, state) => (
                <Content
                  code={code}
                  kind="lesson"
                  slug={id}
                  editing
                  schema={schema}
                  choices={choices}
                  stages={stages}
                  revision={revision}
                  embedded
                  close={closeLesson}
                  backLabel="Részletező bezárása"
                  onStateChange={state}
                />
              )}
              renderNewLesson={(created, cancel) => (
                <NewEntity
                  code={code}
                  kind="lesson"
                  revision={revision}
                  choices={choices}
                  initialVisibility={publication?.visibility ?? "internal"}
                  onCreated={created}
                  onDone={cancel}
                />
              )}
            />
          ) : draft.type === "strand" && doc ? (
            <FormattedTextContext.Provider value={formatted}>
              <StrandEditor
                code={code}
                strand={draft}
                doc={doc}
                defs={defs}
                properties={properties}
                choices={choices}
                onEditingChange={setGoalOpen}
                disabled={blocked}
                onChange={setDraft}
                form={groupedFields}
              />
            </FormattedTextContext.Provider>
          ) : (
            groupedFields
          )}
          {Object.keys(draft).some(
            (k) => k.startsWith("x-") && k !== draftFlag,
          ) && (
            <details className="editor-group">
              <summary>Megőrzött kiterjesztések</summary>
              <p className="muted text-sm">
                A meglévő kiterjesztéseket mentéskor veszteségmentesen
                megőrizzük.
              </p>
              <SchemaField
                label="Szakértői kiterjesztések"
                schema={{ type: "object" }}
                defs={defs}
                choices={choices}
                disabled={blocked}
                value={Object.fromEntries(
                  Object.entries(draft).filter(
                    ([k]) => k.startsWith("x-") && k !== draftFlag,
                  ),
                )}
                onChange={(v) =>
                  setDraft((old: any) => ({
                    ...Object.fromEntries(
                      Object.entries(old).filter(
                        ([k]) => !k.startsWith("x-") || k === draftFlag,
                      ),
                    ),
                    ...v,
                  }))
                }
              />
            </details>
          )}
          {!!initial.provenance?.unreviewedFields?.length && (
            <section className="section">
              <h2>Átnézendő mezők</h2>
              {initial.provenance.unreviewedFields.map((field: string) => (
                <div className="list-row" key={field}>
                  <span>{fieldLabel(field, properties[field])}</span>
                  <Button
                    variant={"outline"}
                    size={"sm"}
                    disabled={blocked}
                    onClick={() => void review(field)}
                  >
                    Ellenőriztem
                  </Button>
                </div>
              ))}
            </section>
          )}
          <ErrorPanel error={error} />
          {error instanceof ApiError && error.status === 409 && (
            <Button
              variant={"outline"}
              size={"sm"}
              disabled={blocked}
              onClick={() => void refresh()}
            >
              Friss változat összehasonlítása
            </Button>
          )}
    </>
  );
  const badge = <PublicationBadge state={publication} />;
  if (embedded)
    return (
      <div
        className="entity-document embedded-lesson"
        data-kind={draft.type}
      >
        {bar}
        <div className="page-heading">
          <div>
            <p className="eyebrow">{level}</p>
            <h3>{draft.name}</h3>
            {badge}
          </div>
          {closeButton}
        </div>
        {fields}
        <div className="section">{versions}</div>
        {dialogs}
      </div>
    );
  return (
    <>
      {/* An open lesson shows its own: that is what is being edited. */}
      {!moduleActive && bar}
      <AdminFormPage
        className="entity-document"
        wide={draft.type === "unit" || draft.type === "strand"}
        header={
          <AdminPageHeader
            eyebrow={level}
            title={draft.name}
            status={badge}
            actions={closeButton}
          />
        }
        aside={moduleActive ? undefined : versions}
        asideLabel="Az elem változatai"
      >
        <div data-kind={draft.type}>
          {fields}
          {references}
        </div>
      </AdminFormPage>
      {dialogs}
    </>
  );
}
export function ReadEntity({ entity, code }: { entity: any; code: string }) {
  const readerBase = useContext(LinkHrefContext) ?? base(code, false);
  const title = useContext(LinkTitleContext);
  return (
    <article className="prose">
      {entity.body && (
        <>
          <Provenance compact entity={entity} field="body" />
          {entity.type === "tool" && isHtml(entity.body) ? <ToolHtml value={entity.body} href={readerBase} title={title} /> :
            <Markdown>{wikiLinks(entity.body, readerBase, title)}</Markdown>}
        </>
      )}
      {Object.entries(entity)
        .filter(
          ([key]) =>
            !["id", "type", "name", "body", "provenance"].includes(key) &&
            (!key.startsWith("x-") || key === "x-bps-goal"),
        )
        .map(([key, value]) => (
          <section key={key}>
            <h2>{fieldLabel(key, {})}</h2>
            <Provenance compact entity={entity} field={key} />
            {entity.type === "tool" && key === "resources" && Array.isArray(value) && (
              <ResourceLinks resources={value} />
            )}
            <Value value={value} field={key} code={code} />
          </section>
        ))}
    </article>
  );
}
function Value({
  value,
  field,
  code,
}: {
  value: any;
  field: string;
  code: string;
}) {
  const title = useContext(LinkTitleContext);
  const href = useContext(LinkHrefContext);
  if (value === null || value === undefined) return null;
  if (field === "rubric" && Array.isArray(value))
    return value.length ? (
      <RubricTable
        rows={value}
        columns={rubricKeys(value).map((key) => ({
          key,
          label: fieldLabel(key, {}),
        }))}
        cell={(row, key) =>
          row[key] === undefined ? (
            "—"
          ) : (
            <Value value={row[key]} field={key} code={code} />
          )
        }
      />
    ) : (
      <p className="muted">Még nincs megadva.</p>
    );
  const isOutcome = field === "outcomes" || field === "learningOutcomes";
  if (Array.isArray(value) && isOutcome)
    return (
      <ChapterList goals={value}>
        {(goal) => (
          <li key={goal.id} id={goal.id}>
            <Value value={goal} field={field} code={code} />
          </li>
        )}
      </ChapterList>
    );
  if (Array.isArray(value))
    return (
      <ul>
        {value.map((v, i) => (
          <li key={v?.id ?? i} id={v?.id}>
            <Value value={v} field={field} code={code} />
          </li>
        ))}
      </ul>
    );
  if (typeof value === "object")
    return (
      <dl>
        {Object.entries(value)
          .filter(([k]) => k !== "id" && !(isOutcome && k === "chapter"))
          .map(([k, v]) => (
            <div key={k}>
              <dt>{fieldLabel(k, {})}</dt>
              <dd>
                <Value value={v} field={k} code={code} />
              </dd>
            </div>
          ))}
      </dl>
    );
  const target: Record<string, string> = {
    strands: "strand",
    subStrands: "strand",
    concepts: "concept",
    broader: "concept",
    related: "concept",
    tools: "tool",
    units: "unit",
    programme: "programme",
    lessons: "lesson",
    activities: "activity",
    threads: "thread",
    buildsTowards: "unit",
  };
  if (
    typeof value === "string" &&
    (target[field] || field === "supports" || field === "ref")
  ) {
    const ref = target[field] ? target[field] + "/" + value : value;
    if (href) return <a href={href(ref)}>{title?.(ref) ?? value}</a>;
    const [owner, fragment] = ref.split("#");
    return (
      <a
        href={
          base(code, false) +
          (owner === "curriculum" ? "" : owner + "/") +
          (fragment ? "#" + fragment : "")
        }
      >
        {value}
      </a>
    );
  }
  if (typeof value === "boolean") return <span>{value ? "Igen" : "Nem"}</span>;
  if (
    field === "url" &&
    typeof value === "string" &&
    curriculumImagePath(value)
  )
    return <CurriculumImagePreviews value={value} />;
  return (
    <Markdown>
      {wikiLinks(String(value), href ?? base(code, false), title)}
    </Markdown>
  );
}
export function ErrorPanel({ error }: { error?: Error }) {
  if (!error) return null;
  return (
    <div role="alert" className="error">
      <strong>{error.message}</strong>
      {error instanceof ApiError && error.body?.errors && (
        <ul>
          {Object.entries(error.body.errors).map(([key, value]) => (
            <li key={key}>
              {key}: {Array.isArray(value) ? value.join("; ") : String(value)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
export function useDirty(dirty: boolean) {
  const current = useRef(dirty);
  current.current = dirty;
  useEffect(() => {
    if (!dirty) return;
    const before = (e: BeforeUnloadEvent) => {
      if (!current.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", before);
    const remove = guardNavigation(
      () =>
        !current.current ||
        window.confirm(
          "Nem mentett változásaid vannak. Eldobod őket és továbblépsz?",
        ),
    );
    return () => {
      window.removeEventListener("beforeunload", before);
      remove();
    };
  }, [dirty]);
  return () => {
    current.current = false;
  };
}
export function NewOutcome({
  code,
  owner,
  pillars,
  choices,
  revision,
  year,
  stageYears = [],
  stageName = "",
  done,
}: {
  code: string;
  owner: string;
  pillars: { id: string; name: string }[];
  choices: Choice[];
  revision: number;
  year: string;
  stageYears?: number[];
  stageName?: string;
  done: (reference?: string) => void;
}) {
  const [selected, setSelected] = useState(
    owner || "strand/" + (pillars[0]?.id ?? ""),
  );
  const [text, setText] = useState("");
  const [kind, setKind] = useState("skill");
  const hasKind = !selected.startsWith("strand/");
  const [placeInStage, setPlaceInStage] = useState(stageYears.length > 0);
  const [depth, setDepth] = useState(stageYears.length ? "" : "introduce");
  const [error, setError] = useState<Error>();
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const markClean = useDirty(!!text.trim());
  async function save() {
    setBusy(true);
    try {
      const result = await write(code + "/outcomes/", "POST", revision, {
        owner: selected,
        text,
        kind: hasKind ? kind : undefined,
        year_groups: placeInStage ? stageYears : year ? [Number(year)] : [],
        depth: depth || "introduce",
      });
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      markClean();
      done(result.data.reference);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="new-content" aria-label="Új tanulási eredmény">
      <h2>Mit lehessen megtanulni?</h2>
      <p className="muted">
        Az eredményhez utána fogalmakat és előfeltételeket kapcsolhatsz.
        {year
          ? ` Ajánlott bevezetés: ${year}. évfolyam.`
          : " Az ajánlott elhelyezést később adhatod meg."}
      </p>
      <Field className="field">
        <span>Hová tartozik?</span>
        <Select value={selected} onChange={(e) => setSelected(e.target.value)}>
          {choices
            .filter((c) => ["strand", "programme", "unit"].includes(c.type))
            .map((c) => (
              <option value={c.reference} key={c.reference}>
                {c.name} · {kinds[c.type]}
              </option>
            ))}
        </Select>
      </Field>
      {hasKind && (
        <Field className="field">
          <span>Az eredmény fajtája</span>
          <Select value={kind} onChange={(e) => setKind(e.target.value)}>
            {Object.entries(outcomeKinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field className="field">
        <span>Tanulási eredmény</span>
        <Textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="A diák képes…"
        />
      </Field>
      {stageYears.length > 0 && (
        <>
          <Field className="field">
            <span>
              <Input
                type="checkbox"
                checked={placeInStage}
                onChange={(e) => setPlaceInStage(e.target.checked)}
              />{" "}
              Elhelyezés a kiválasztott szakasz évfolyamain: {stageName} (
              {stageYears.join(", ")}.)
            </span>
          </Field>
          {placeInStage && (
            <Field className="field">
              <span>Tanulási mélység a kiválasztott szakaszban</span>
              <Select value={depth} onChange={(e) => setDepth(e.target.value)}>
                <option value="">Válassz tanulási mélységet…</option>
                <option value="introduce">Bevezetés</option>
                <option value="deepen">Elmélyítés</option>
                <option value="apply">Alkalmazás</option>
                <option value="transfer">Új helyzetben használat</option>
              </Select>
            </Field>
          )}
        </>
      )}
      <ErrorPanel error={error} />
      <div className="actions">
        <Button variant={"outline"} size={"sm"} onClick={() => done()}>
          Mégse
        </Button>
        <Button
          disabled={
            busy || !text.trim() || !selected || (placeInStage && !depth)
          }
          onClick={() => void save()}
        >
          <Plus size={16} />
          Eredmény mentése
        </Button>
      </div>
      <p className="muted text-xs mt-3">
        Az első mentéstől nyilvános, a tulajdonos láthatósága szerint.
      </p>
    </section>
  );
}
export function NewEntity({
  code,
  kind,
  onDone,
  revision,
  choices,
  initialStrands = [],
  initialVisibility,
  topic = false,
  initialParent,
  onCreated,
  chooseKind = true,
}: {
  code: string;
  kind: string;
  /** false when the page already decided the type, e.g. "Új modul". */
  chooseKind?: boolean;
  onDone: () => void;
  revision: number;
  choices: Choice[];
  initialStrands?: string[];
  initialVisibility?: "public" | "internal";
  topic?: boolean;
  initialParent?: string;
  onCreated?: (entity: any) => Promise<void>;
}) {
  const [type, setType] = useState(kind || "concept");
  const [parent, setParent] = useState(() =>
    topic ? (initialParent ?? "") : "curriculum",
  );
  const [name, setName] = useState("");
  const [error, setError] = useState<Error>();
  const [created, setCreated] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const client = useQueryClient();
  const markClean = useDirty(!!name.trim());
  async function save() {
    setBusy(true);
    try {
      let slug = slugify(name),
        n = 2;
      while (choices.some((c) => c.type === type && c.id === slug))
        slug = slugify(name) + "-" + n++;
      const entity: any = {
        type,
        id: slug,
        name,
        status: "draft",
        visibility: initialVisibility ?? "internal",
      };
      if (type !== "strand" && initialStrands.length)
        entity.strands = initialStrands;
      if (type === "programme")
        Object.assign(entity, { yearGroups: [9], units: [] });
      if (type === "thread") entity.description = name;
      if (!created) {
        // A new item overwrites nothing, so a save elsewhere must not stop it.
        const create = (at: number) =>
          write(code + "/entities/", "POST", at, {
            entity,
            ...(type === "strand" ? { reference: parent } : {}),
          });
        await create(revision).catch((e) => {
          if (!(e instanceof ApiError && e.status === 409)) throw e;
          return create(e.body.revision);
        });
        setCreated(entity);
      }
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      if (onCreated) {
        await onCreated(created ?? entity);
        markClean();
        return;
      }
      markClean();
      onDone();
      navigate(
        contentHref(
          base(code, true),
          type + "/" + slug,
          topic ? "?view=plan" : window.location.search,
        ),
      );
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="new-content">
      <h2>
        {topic
          ? "Új téma"
          : onCreated
            ? "Új foglalkozás"
            : !chooseKind && kinds[kind]
              ? `Új ${kinds[kind].toLowerCase()}`
              : "Új tartalom"}
      </h2>
      {type !== "strand" && initialStrands.length > 0 && (
        <p className="muted">
          Kezdő pillérbesorolás a kiválasztott feltételből:{" "}
          {initialStrands
            .map(
              (id) =>
                choices.find((c) => c.type === "strand" && c.id === id)?.name ??
                id,
            )
            .join(", ")}
          . A következő szerkesztőoldalon módosítható.
        </p>
      )}
      {!topic && chooseKind && (
        <Field className="field">
          <span>Tartalomtípus</span>
          <Select
            disabled={busy || !!created || !!onCreated}
            value={type}
            onChange={(e) => setType(e.target.value)}
          >
            {Object.entries(kinds).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <Field className="field">
        <span>Név</span>
        <Input
          disabled={busy || !!created}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </Field>
      {type === "strand" && (
        <Field className="field">
          <span>{topic ? "Fejlesztési terület" : "Szülő"}</span>
          <Select
            disabled={busy || !!created}
            value={parent}
            onChange={(e) => setParent(e.target.value)}
          >
            {topic ? (
              <option value="">Válassz fejlesztési területet…</option>
            ) : (
              <option value="curriculum">Tantárgy</option>
            )}
            {choices
              .filter((choice) =>
                topic
                  ? choice.level === "developmentArea"
                  : choice.level && choice.level !== "topic",
              )
              .map((choice) => (
                <option key={choice.reference} value={choice.reference}>
                  {!topic &&
                    choice.level &&
                    strandLevelNames[choice.level] + " · "}
                  {choice.name}
                </option>
              ))}
          </Select>
        </Field>
      )}
      <p className="muted text-xs">
        Azonosító: {slugify(name) || "a névből készül"}
        {!initialVisibility &&
          " · Piszkozatként jön létre: a Közzététel gombig nem nyilvános."}
      </p>
      <ErrorPanel error={error} />
      {error && created && (
        <p>
          A foglalkozás már létrejött. Az újrapróbálás a modulhoz rendelést
          folytatja.
        </p>
      )}
      <div className="actions">
        <Button
          variant={"outline"}
          size={"sm"}
          disabled={busy}
          onClick={onDone}
        >
          Mégse
        </Button>
        <Button
          disabled={busy || !slugify(name) || (topic && !parent)}
          onClick={() => void save()}
        >
          {created && error
            ? "Hozzárendelés újrapróbálása"
            : onCreated
              ? "Létrehozás és listához adás"
              : "Létrehozás és szerkesztés"}
        </Button>
      </div>
    </section>
  );
}
