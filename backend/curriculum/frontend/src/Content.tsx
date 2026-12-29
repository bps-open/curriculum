import { isHtml, toolDocument, ResourceLinks, ToolHtml } from "./ToolContent";
import { Button, Field, Select, Textarea, Input } from "@bps/ui/react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Markdown from "./ScopedMarkdown";
import { Plus, Undo2, Redo2 } from "lucide-react";
import { ApiError, type Envelope, read, reportPresence, write } from "./api";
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
import { ModuleEditor, type EditorState } from "./ModuleEditor";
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
  PublicationBadge,
  PublishDialog,
  RevisionHistory,
  useRevisionStates,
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
  onSaved?: () => Promise<void>;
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
  onSaved,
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
        onSaved={onSaved}
      />
    </>
  );
}
/** The bar's height changes with its messages; sticky toolbars and scrolling follow it. */
function trackSaveBarHeight(bar: HTMLElement | null) {
  const main = bar?.closest("main");
  if (!bar || !main) return;
  const observer = new ResizeObserver(() =>
    main.style.setProperty("--sticky-top", `${bar.offsetHeight}px`),
  );
  observer.observe(bar);
  return () => {
    observer.disconnect();
    main.style.removeProperty("--sticky-top");
  };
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
  onSaved,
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
  onSaved?: () => Promise<void>;
}) {
  const history = useDraftHistory(initial);
  const draft = history.value;
  const setDraft = history.change;
  const reference = `${draft.type}/${draft.id}`;
  const states = useRevisionStates(code, editing);
  const publication = states.data?.data[reference];
  const [publishRevision, setPublishRevision] = useState<number>();
  const [original, setOriginal] = useState(initial);
  const hasDraft =
    publication?.has_unpublished_changes ||
    (original.type === "unit" &&
      Array.isArray(original.lessons) &&
      original.lessons.some(
        (slot: unknown) =>
          typeof slot === "string" &&
          states.data?.data[`lesson/${slot}`]?.has_unpublished_changes,
      ));
  const previewParams = new URLSearchParams(window.location.search);
  previewParams.delete("view");
  previewParams.delete("editing");
  previewParams.set("scope", "preview");
  const [revision, setRevision] = useState(initialRevision);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | Error>();
  const [message, setMessage] = useState("");
  const [conflicts, setConflicts] = useState<string[]>([]);
  const [remote, setRemote] = useState<any>();
  const client = useQueryClient();
  const [moduleActive, setModuleActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const blocked = uploading || busy || moduleActive || publishRevision !== undefined;
  const dirty = JSON.stringify(draft) !== JSON.stringify(original);
  // An opened goal is not part of the draft until it is finished.
  const [goalOpen, setGoalOpen] = useState(false);
  useDirty(dirty || uploading || goalOpen);
  const defs = schema?.$defs ?? {};
  const properties =
    defs[draft.type.charAt(0).toUpperCase() + draft.type.slice(1)]
      ?.properties ?? {};
  const [notice, setNotice] = useState("");
  const path = code + "/entities/" + draft.type + "/" + draft.id + "/";
  // An answer from the server may arrive after more typing; it must meet the latest text.
  const latest = useRef({ draft, original, revision, blocked });
  useEffect(() => {
    latest.current = { draft, original, revision, blocked };
  });
  const presence = useQuery({
    queryKey: ["curriculum-presence", path],
    queryFn: () => reportPresence(path, dirty),
    enabled: editing,
    retry: false,
    gcTime: 0,
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
  });
  const seen = presence.data;
  const openConflicts = conflicts.filter(
    (key) => JSON.stringify(draft[key]) !== JSON.stringify(remote?.[key]),
  );
  /** Puts the local changes on top of a newer saved version. */
  function rebase(
    next: Envelope<{ entity: any }>,
    from = latest.current.original,
    local = latest.current.draft,
  ) {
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
    setOriginal(saved);
    setRevision(next.revision);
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
      setRevision(seen.revision);
      return;
    }
    read<Envelope<{ entity: any }>>(path, true).then(
      (next) => {
        const now = latest.current;
        if (!now.blocked && next.revision > now.revision) rebase(next);
      },
      () => {}, // The next report tries again.
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs per server answer
  }, [presence.dataUpdatedAt, blocked, revision]);
  useEffect(() => {
    onStateChange?.({ dirty, busy });
  }, [dirty, busy, onStateChange]);
  useEffect(
    () => () => onStateChange?.({ dirty: false, busy: false }),
    [onStateChange],
  );
  const formatted = useMemo(
    () => ({ code, fields: formattedFields[draft.type] ?? [] }),
    [code, draft.type],
  );
  async function save(value = draft) {
    setBusy(true);
    setError(undefined);
    setNotice("");
    try {
      let from = original,
        at = revision;
      for (let attempt = 1; ; attempt++) {
        try {
          const result = await write(path, "PUT", at, { entity: value });
          at = result.revision;
          setRevision(at);
          break;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 409) || attempt === 4)
            throw e;
        }
        // Someone saved meanwhile. Different fields merge, the same one is asked.
        const next = await read<Envelope<{ entity: any }>>(path, true);
        const merged = rebase(next, from, value);
        if (merged.conflicts.length) return;
        value = merged.result;
        from = toolDocument(next.data.entity);
        at = next.revision;
      }
      setOriginal(structuredClone(value));
      if (value !== draft) setDraft(structuredClone(value));
      setConflicts([]);
      setMessage("Piszkozat mentve.");
      void client.invalidateQueries({ queryKey: ["curriculum", code] });
      await onSaved?.();
      return at;
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  async function startPublish() {
    if (dirty) {
      const at = await save();
      if (at !== undefined) setPublishRevision(at);
      return;
    }
    setBusy(true);
    setError(undefined);
    try {
      // A lesson may have been saved since this module last reported presence.
      const current = await read<Envelope<{ entity: any }>>(path, true);
      rebase(current);
      setPublishRevision(current.revision);
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }
  async function updateFromServer() {
    const current = await read<Envelope<{ entity: any }>>(path, true);
    history.reset(toolDocument(current.data.entity));
    setOriginal(toolDocument(current.data.entity));
    setRevision(current.revision);
    setConflicts([]);
    // The entity and revision are already current. Refresh other projections without
    // holding the publication dialog open until the entire curriculum reloads.
    void client.invalidateQueries({ queryKey: ["curriculum", code] });
    await onSaved?.();
  }
  async function changePublication(action: "discard" | "unpublish") {
    if (
      !window.confirm(
        action === "discard"
          ? "Elveted a mentett piszkozatot és visszatérsz a közzétett változathoz?"
          : "Visszavonod a közzétételt? A mentett piszkozat megmarad.",
      )
    )
      return;
    setBusy(true);
    setError(undefined);
    try {
      await write(`${code}/${action}/`, "POST", revision, {
        references: [reference],
      });
      await updateFromServer();
      setMessage(
        action === "discard" ? "Piszkozat elvetve." : "Közzététel visszavonva.",
      );
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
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
    if (!own) setDraft((old: any) => ({ ...old, [key]: remote[key] }));
    setConflicts(conflicts.filter((k) => k !== key));
  }
  async function review(field: string) {
    setBusy(true);
    try {
      await write(code + "/reviews/", "POST", revision, {
        reference: draft.type + "/" + draft.id,
        field,
      });
      setMessage("Az átnézést rögzítettük.");
      await client.invalidateQueries({ queryKey: ["curriculum", code] });
      const current = await read<Envelope<{ entity: any }>>(
        code + "/entities/" + draft.type + "/" + draft.id + "/",
        true,
      );
      history.reset(toolDocument(current.data.entity));
      setOriginal(toolDocument(current.data.entity));
      setRevision(current.revision);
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
  const removedFields = changedFields.filter(
    (key) => !Object.hasOwn(draft, key),
  );
  const incomplete =
    dirty && draft.type === "strand" ? incompleteGoals(draft) : [];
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
  return (
    <div
      className={
        embedded ? "entity-document embedded-lesson" : "entity-document"
      }
      data-kind={draft.type}
    >
      {editing && !moduleActive && (
        <section
          ref={trackSaveBarHeight}
          className="entity-save-bar"
          aria-label={embedded ? "Foglalkozás mentése" : "Adatlap mentése"}
          data-dirty={dirty}
        >
          <div className="entity-save-state" role="status" aria-live="polite">
            <strong>
              {busy
                ? "Mentés folyamatban…"
                : dirty
                  ? "Nem mentett módosítások"
                  : "Minden módosítás elmentve"}
            </strong>
            <div>
              <PublicationBadge state={publication} />
            </div>
            {states.error && (
              <p role="alert">
                A közzétételi állapot nem tölthető be: {states.error.message}
              </p>
            )}
            {!dirty && message && <p>{message}</p>}
            {removedFields.length > 0 && (
              <p>
                Eltávolítva:{" "}
                {removedFields
                  .map((key) => fieldLabel(key, properties[key]))
                  .join(", ")}
              </p>
            )}
            {notice && <p>{notice}</p>}
            {openConflicts.length > 0 && (
              <p className="text-destructive">
                Ugyanazt más is módosította. Válassz lejjebb a két változat
                közül, utána menthetsz.
              </p>
            )}
            {incomplete.length > 0 && (
              <p className="text-destructive">
                Mentés előtt egészítsd ki:{" "}
                {incomplete
                  .map((goal) => goal.text.trim() || "új cél")
                  .join(" · ")}
              </p>
            )}
            {goalOpen && <p>Mentéshez előbb fejezd be a megnyitott célt.</p>}
            {!!seen?.editors.length && (
              <p>
                {seen.editors
                  .map(
                    ({ name, dirty }) =>
                      name + (dirty ? " most módosítja" : " is megnyitotta"),
                  )
                  .join(" · ")}
              </p>
            )}
            {error && (
              <p role="alert" className="text-destructive">
                A mentést nem sikerült visszaigazolni: {error.message} A
                módosításaid megmaradtak.
              </p>
            )}
          </div>
          <div className="entity-save-actions">
            <Button
              type="button"
              variant="outline"
              size="sm"
              title="Visszavonás"
              aria-label="Visszavonás"
              disabled={blocked || goalOpen || !history.canUndo}
              onClick={() => {
                history.undo();
                setMessage("");
              }}
            >
              <Undo2 size={16} aria-hidden />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              title="Újra"
              aria-label="Újra"
              disabled={blocked || goalOpen || !history.canRedo}
              onClick={() => {
                history.redo();
                setMessage("");
              }}
            >
              <Redo2 size={16} aria-hidden />
            </Button>
            <Button
              type="button"
              disabled={
                blocked ||
                !dirty ||
                openConflicts.length > 0 ||
                incomplete.length > 0 ||
                goalOpen
              }
              onClick={() => void save()}
            >
              {busy ? "Mentés…" : "Mentés"}
            </Button>
            {hasDraft && (
              <Button type="button" variant="outline" size="sm" asChild>
                <a
                  href={
                    base(code, false) +
                    reference +
                    "/?" +
                    previewParams.toString() +
                    (embedded ? "" : window.location.hash)
                  }
                  onClick={(event) => {
                    if (dirty || blocked) {
                      event.preventDefault();
                      setError(
                        new Error("Előnézet előtt mentsd a módosításokat."),
                      );
                    }
                  }}
                >
                  Előnézet
                </a>
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={
                blocked ||
                !publication ||
                openConflicts.length > 0 ||
                incomplete.length > 0 ||
                goalOpen
              }
              onClick={() => void startPublish()}
            >
              Mentés és közzététel
            </Button>
            {publication?.live && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={blocked || dirty}
                onClick={() => void changePublication("unpublish")}
              >
                Közzététel visszavonása
              </Button>
            )}
            {publication?.live_revision &&
              publication.has_unpublished_changes && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={blocked || dirty}
                  onClick={() => void changePublication("discard")}
                >
                  Piszkozat elvetése
                </Button>
              )}
            <RevisionHistory
              code={code}
              reference={reference}
              disabled={blocked || dirty}
              onUpdated={updateFromServer}
            />
          </div>
        </section>
      )}
      {publishRevision !== undefined && (
        <PublishDialog
          code={code}
          revision={publishRevision}
          initial={[reference]}
          candidates={[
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
                    choices.find((c) => c.reference === `lesson/${id}`)?.name ??
                    id,
                }))
              : []),
          ]}
          audience={
            publication?.visibility ??
            (draft.visibility === "public" ? "public" : "internal")
          }
          close={() => setPublishRevision(undefined)}
          done={async () => {
            await updateFromServer();
            setMessage("Közzétéve.");
          }}
        />
      )}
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
      <div className="page-heading">
        <div>
          <p className="eyebrow">
            {(draft.type === "strand" &&
              strandLevel(
                draft,
                choices.find((c) => c.reference === `strand/${draft.id}`)
                  ?.level,
              )) ||
              kinds[draft.type]}{" "}
          </p>
          {embedded ? <h3>{draft.name}</h3> : <h1>{draft.name}</h1>}
        </div>
        <Button variant={"outline"} size={"sm"} onClick={close}>
          {backLabel}
        </Button>
      </div>
      <Provenance entity={original} />
      {embedded &&
        backlinks.filter((link) => link.reference.startsWith("unit/")).length >
          1 && (
          <p className="muted text-sm">
            Több modul is használja ezt a foglalkozást. A módosítás mindegyikben
            megjelenhet közzétételkor.
          </p>
        )}
      {editing ? (
        <>
          {draft.type === "unit" ? (
            <ModuleEditor
              unit={draft}
              revision={revision}
              dirty={dirty}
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
              renderLesson={(id, closeLesson, state, saved) => (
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
                  onSaved={saved}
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
                    disabled={blocked || dirty}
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
      ) : (
        <ReadEntity entity={initial} code={code} />
      )}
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
    </div>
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
