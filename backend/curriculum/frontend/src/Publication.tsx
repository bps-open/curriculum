import { useEffect, useState } from "react";
import {
  ActionDialog,
  Alert,
  AlertDescription,
  Badge,
  Button,
  Field,
  HistoryList,
  Input,
  Select,
  Textarea,
} from "@bps/ui/react";
import { useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  atLatest,
  publishDrafts,
  readPresence,
  revisionHistory,
  revisionStates,
  write,
  type PublicationAudience,
  type RevisionRecord,
  type RevisionState,
} from "./api";
import { fieldLabel } from "./SchemaForm";
import { base } from "./router";
import type { Document } from "./workflow-model";

export function useRevisionStates(code: string, enabled = true) {
  return useQuery({
    queryKey: ["curriculum", code, "revisions"],
    queryFn: () => revisionStates(code),
    enabled,
    refetchOnWindowFocus: "always",
    refetchInterval: 15000,
  });
}
export function PublicationBadge({ state }: { state?: RevisionState }) {
  if (!state) return null;
  return (
    <span className="inline-flex flex-wrap gap-2 text-sm font-normal tracking-normal">
      <Badge variant={state.live ? "success" : "warning"}>
        {state.live
          ? `Közzétéve · ${state.visibility === "public" ? "Nyilvános" : "Belső"}`
          : "Piszkozat"}
      </Badge>
      {state.live && state.has_unpublished_changes && (
        // On a wide page the bar in the header shows it.
        <Badge variant="warning" className="xl:hidden">
          Közzé nem tett módosítások
        </Badge>
      )}
    </span>
  );
}

const audienceNames = { public: "Nyilvános", internal: "Belső" };
export type Candidate = { reference: string; name: string };
/** The items with something to publish. */
export function changedReferences(
  states: Record<string, RevisionState> | undefined,
  candidates: Candidate[],
) {
  return candidates
    .map((c) => c.reference)
    .filter((ref) => states?.[ref]?.has_unpublished_changes);
}
/** When any of these items was last saved. */
export function lastSaved(
  states: Record<string, RevisionState> | undefined,
  references: string[],
) {
  return references
    .map((ref) => states?.[ref]?.saved_at)
    .filter((at) => at != null)
    .sort()
    .at(-1);
}
const isNew = (state?: RevisionState) =>
  !!state && !state.live && state.live_revision === null;

export function PublishDialog({
  code,
  initial,
  candidates,
  main,
  title = "Közzététel",
  close,
  done,
}: {
  code: string;
  initial: string[];
  candidates: Candidate[];
  /** The item whose own audience can be changed here. */
  main?: string;
  title?: string;
  close: () => void;
  done: () => Promise<void>;
}) {
  const states = useRevisionStates(code);
  const [selected, setSelected] = useState(initial);
  const mainState = main ? states.data?.data[main] : undefined;
  const [mainChoice, setMainChoice] = useState<PublicationAudience>();
  const [newChoice, setNewChoice] = useState<PublicationAudience>();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  // A new item has no audience yet; nothing goes public without a choice.
  const mainAudience =
    mainChoice ??
    (mainState && !isNew(mainState) ? mainState.visibility : null) ??
    "internal";
  const newAudience =
    newChoice ?? (main ? mainAudience : ("internal" as const));
  const visibilities: Record<string, PublicationAudience> =
    main && mainChoice && selected.includes(main)
      ? { [main]: mainChoice }
      : {};
  const revision = states.data?.revision;
  const publish = (dry: boolean) =>
    atLatest(revision!, (at) =>
      publishDrafts(
        code,
        at,
        selected,
        newAudience,
        visibilities,
        dry ? "" : message,
        dry,
      ),
    );
  const plan = useQuery({
    queryKey: [
      "publish-plan",
      code,
      revision,
      selected,
      newAudience,
      visibilities,
    ],
    queryFn: () => publish(true),
    enabled: !!selected.length && revision !== undefined,
    retry: false,
    staleTime: 0,
  });
  const presence = useQueries({
    queries: selected
      .filter((ref) => ref.includes("/"))
      .map((ref) => ({
        queryKey: ["publish-presence", code, ref],
        queryFn: () => readPresence(code, ref),
        refetchInterval: 5000,
        retry: false,
        staleTime: 0,
      })),
  });
  const names = new Map(candidates.map((c) => [c.reference, c.name]));
  const editing = [
    ...new Set(
      presence.flatMap((query) =>
        (query.data?.editors ?? [])
          .filter((editor) => editor.dirty)
          .map((editor) => editor.name),
      ),
    ),
  ];
  const audiences = new Map(
    plan.data?.data.audiences.map((item) => [item.reference, item]),
  );
  function describe(ref: string) {
    const planned = audiences.get(ref);
    const state = states.data?.data[ref];
    const was = planned ? planned.previous : isNew(state) ? null : state?.visibility;
    const will = planned?.visibility ?? was;
    return [
      // Settings have no audience of their own.
      ref.includes("/") &&
        will &&
        (was && was !== will
          ? `${audienceNames[was]} → ${audienceNames[will]}`
          : audienceNames[will]),
      isNew(state) && "Új",
      !!state?.changed_by.length &&
        `Módosította: ${state.changed_by.join(", ")}`,
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const going = [...selected, ...(plan.data?.data.dependencies ?? [])];
  const mainIsNew = isNew(mainState);
  const otherNew = going.some(
    (ref) => ref !== main && isNew(states.data?.data[ref]),
  );
  async function confirm() {
    setPending(true);
    setError("");
    try {
      await publish(false);
      await done();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <ActionDialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={title}
      description="Az utoljára mentett változatok a szükséges függőségeikkel együtt, egyszerre válnak olvashatóvá."
      confirmLabel={title}
      pending={pending}
      confirmDisabled={
        !plan.data ||
        plan.isFetching ||
        !selected.length ||
        !!plan.error ||
        !!plan.data.data.errors.length
      }
      error={error || plan.error?.message || states.error?.message}
      onConfirm={() => void confirm()}
    >
      {editing.length > 0 && (
        <Alert variant="warning">
          <AlertDescription>
            {editing.join(", ")} most is szerkeszti. Az utoljára mentett
            változat kerül ki.
          </AlertDescription>
        </Alert>
      )}
      {main && selected.includes(main) && (
        <Field label="Közönség">
          <Select
            value={mainAudience}
            onChange={(e) =>
              setMainChoice(e.target.value as PublicationAudience)
            }
          >
            <option value="internal">Belső</option>
            <option value="public">Nyilvános</option>
          </Select>
        </Field>
      )}
      {otherNew && !(main && mainIsNew) && (
        <Field label="Az új elemek közönsége">
          <Select
            value={newAudience}
            onChange={(e) =>
              setNewChoice(e.target.value as PublicationAudience)
            }
          >
            <option value="internal">Belső</option>
            <option value="public">Nyilvános</option>
          </Select>
        </Field>
      )}
      <h3>Publikálandó elemek</h3>
      {candidates.length > 1 && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => setSelected(candidates.map((c) => c.reference))}
        >
          Minden kijelölése
        </Button>
      )}
      {candidates.map((candidate) => (
        <label key={candidate.reference} className="flex items-start gap-2">
          <Input
            type="checkbox"
            aria-label={candidate.name}
            checked={selected.includes(candidate.reference)}
            onChange={(e) =>
              setSelected((old) =>
                e.target.checked
                  ? [...old, candidate.reference]
                  : old.filter((ref) => ref !== candidate.reference),
              )
            }
          />
          <span>
            {candidate.name}
            <span className="block text-sm text-muted-foreground">
              {describe(candidate.reference)}
            </span>
          </span>
        </label>
      ))}
      {plan.isFetching && <p role="status">Függőségek ellenőrzése…</p>}
      {!!plan.data?.data.dependencies.length && (
        <div>
          <h3>Együtt szükséges közzétenni</h3>
          <ul>
            {plan.data.data.dependencies.map((ref) => (
              <li key={ref}>
                {names.get(ref) ?? ref}
                <span className="block text-sm text-muted-foreground">
                  {describe(ref)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!plan.data?.data.shared_lessons.length && (
        <div>
          <h3>Közösen használt foglalkozások</h3>
          <ul>
            {plan.data.data.shared_lessons.map((lesson) => (
              <li key={lesson.reference}>
                {names.get(lesson.reference) ?? lesson.reference} ·{" "}
                {lesson.modules.join(", ")}
              </li>
            ))}
          </ul>
        </div>
      )}
      {!!plan.data?.data.errors.length && (
        <ul role="alert" className="text-destructive">
          {plan.data.data.errors.map((error, i) => (
            <li key={i}>{error}</li>
          ))}
        </ul>
      )}
      <Field label="Megjegyzés (opcionális)">
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </Field>
      {selected.map((ref) => (
        <RevisionComparison
          key={ref}
          code={code}
          reference={ref}
          name={names.get(ref) ?? ref}
        />
      ))}
    </ActionDialog>
  );
}

/** Returns to the published version, or hides it from readers. */
export function WithdrawDialog({
  code,
  action,
  items,
  close,
  done,
}: {
  code: string;
  action: "discard" | "unpublish";
  items: Candidate[];
  close: () => void;
  done: () => Promise<void>;
}) {
  const states = useRevisionStates(code);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const references = items.map((item) => item.reference);
  const heads = (data?: Record<string, RevisionState>) =>
    JSON.stringify(references.map((ref) => data?.[ref]?.latest_revision));
  const authors = [
    ...new Set(
      references.flatMap((ref) => states.data?.data[ref]?.changed_by ?? []),
    ),
  ];
  const names = items.map((item) => `„${item.name}”`).join(", ");
  const title =
    action === "discard" ? "Piszkozat elvetése" : "Közzététel visszavonása";
  async function confirm() {
    if (!states.data) return;
    setPending(true);
    setError("");
    const post = (revision: number) =>
      write(`${code}/${action}/`, "POST", revision, { references });
    try {
      if (action === "unpublish") await atLatest(states.data.revision, post);
      else
        await post(states.data.revision).catch(async (e) => {
          if (!(e instanceof ApiError && e.status === 409)) throw e;
          // Only a save the dialog has already named may be thrown away.
          const fresh = await states.refetch();
          if (!fresh.data || heads(fresh.data.data) !== heads(states.data.data))
            throw new Error(
              "Közben új mentés érkezett ebbe a piszkozatba. Nézd meg, kinek a módosítása veszne el, és erősítsd meg újra.",
            );
          await post(fresh.data.revision);
        });
      await done();
      close();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <ActionDialog
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
      title={title}
      description={
        action === "discard"
          ? `${names}: visszaáll a közzétett változat.`
          : `${names}: az olvasók többé nem látják. A mentett piszkozat megmarad.`
      }
      confirmLabel={title}
      variant="destructive"
      pending={pending}
      confirmDisabled={!states.data}
      error={error || states.error?.message}
      onConfirm={() => void confirm()}
    >
      {action === "discard" && authors.length > 0 && (
        <p>
          Elvesznek a közzététel óta mentett módosítások. Módosította:{" "}
          {authors.join(", ")}.
        </p>
      )}
    </ActionDialog>
  );
}

function FieldComparison({
  before,
  after,
}: {
  before: Record<string, unknown> | null | undefined;
  after: Record<string, unknown> | null | undefined;
}) {
  const fields = [
    ...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})]),
  ].filter(
    (key) => JSON.stringify(before?.[key]) !== JSON.stringify(after?.[key]),
  );
  return fields.length ? (
    <div className="space-y-3">
      {fields.map((key) => (
        <div key={key}>
          <h4>{fieldLabel(key, {})}</h4>
          <div className="comparison">
            <div>
              <p className="muted text-sm">Korábbi</p>
              <pre>
                {before && Object.hasOwn(before, key)
                  ? typeof before[key] === "string"
                    ? (before[key] as string)
                    : JSON.stringify(before[key], null, 2)
                  : "—"}
              </pre>
            </div>
            <div>
              <p className="muted text-sm">Új</p>
              <pre>
                {after && Object.hasOwn(after, key)
                  ? typeof after[key] === "string"
                    ? (after[key] as string)
                    : JSON.stringify(after[key], null, 2)
                  : "—"}
              </pre>
            </div>
          </div>
        </div>
      ))}
    </div>
  ) : (
    <p>Nincs tartalmi eltérés.</p>
  );
}
function RevisionComparison({
  code,
  reference,
  name,
}: {
  code: string;
  reference: string;
  name: string;
}) {
  const history = useQuery({
    queryKey: ["curriculum", code, "revisions", reference],
    queryFn: () => revisionHistory(code, reference),
  });
  const records = history.data?.data ?? [];
  return (
    <details>
      <summary>Módosítások: {name}</summary>
      {history.isPending ? (
        <p>Betöltés…</p>
      ) : history.error ? (
        <p role="alert">{history.error.message}</p>
      ) : (
        <FieldComparison
          before={records.find((r) => r.live)?.content}
          after={records.find((r) => r.latest)?.content}
        />
      )}
    </details>
  );
}
const actionLabels: Record<string, string> = {
  draft: "Piszkozat mentése",
  save: "Mentés",
  publish: "Közzététel",
  unpublish: "Közzététel visszavonása",
  restore: "Visszaállítás",
  discard: "Piszkozat elvetése",
  initial: "Kezdeti változat",
};
const entryTitle = (record: RevisionRecord) =>
  (actionLabels[record.action] ?? record.action) +
  (record.saves > 1 ? ` · ${record.saves} mentés` : "");
const entryMeta = (record: RevisionRecord) =>
  `${record.author} · ${new Date(record.created_at).toLocaleString("hu-HU")}`;

/** The latest versions beside the form; the dialog has them all. */
export function HistoryPanel(props: Parameters<typeof RevisionHistory>[0]) {
  const { code, reference } = props;
  const history = useQuery({
    queryKey: ["curriculum", code, "revisions", reference],
    queryFn: () => revisionHistory(code, reference),
  });
  return (
    <section className="flex flex-col items-start gap-3" aria-label="Előzmények">
      <h2 className="text-sm font-semibold">Előzmények</h2>
      {history.error ? (
        <p role="alert">{history.error.message}</p>
      ) : history.isPending ? (
        <p>Betöltés…</p>
      ) : (
        <HistoryList
          className="w-full"
          entries={history.data.data.slice(0, 4).map((record) => ({
            id: record.id,
            title: entryTitle(record),
            meta: entryMeta(record),
            reason: record.message || undefined,
          }))}
        />
      )}
      <RevisionHistory {...props} label="Összes változat és visszaállítás…" />
    </section>
  );
}
export function RevisionHistory({
  code,
  reference,
  disabled,
  label = "Előzmények",
  beforeOpen,
  onUpdated,
}: {
  code: string;
  reference: string;
  disabled: boolean;
  label?: string;
  /** Saves what is still being typed; false keeps the dialog closed. */
  beforeOpen?: () => Promise<boolean>;
  onUpdated: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const history = useQuery({
    queryKey: ["curriculum", code, "revisions", reference],
    queryFn: () => revisionHistory(code, reference),
    enabled: open,
  });
  const records = history.data?.data ?? [];
  const revision = records.find((r) => r.id === selected);
  async function restore(id: number) {
    if (!history.data) return;
    setPending(true);
    setError("");
    try {
      await atLatest(history.data.revision, (revision) =>
        write(`${code}/revisions/${id}/restore/`, "POST", revision, {}),
      );
      await onUpdated();
      setSelected(undefined);
      setOpen(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      <Button
        size="sm"
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={async () => {
          if (!beforeOpen || (await beforeOpen())) setOpen(true);
        }}
      >
        {label}
      </Button>
      <ActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Revíziók"
        description="A kiválasztott változatból új piszkozat készül. A közzétett tartalom nem változik."
        confirmLabel="Visszaállítás piszkozatként"
        confirmDisabled={!revision?.content || disabled}
        pending={pending}
        error={error || history.error?.message}
        onConfirm={() => {
          if (revision) void restore(revision.id);
        }}
      >
        {history.isPending && <p>Betöltés…</p>}
        {records.map((r) => (
          <label className="block border-b border-border py-2" key={r.id}>
            <Input
              className="mr-2"
              type="radio"
              name="revision"
              checked={selected === r.id}
              onChange={() => setSelected(r.id)}
            />
            {entryTitle(r)} · {entryMeta(r)}
            <span className="block text-sm">
              #{r.id} {r.live && <Badge>Élő</Badge>}{" "}
              {r.latest && <Badge>Legutóbbi</Badge>}
              {r.message && ` · ${r.message}`}
            </span>
          </label>
        ))}
        {revision && (
          <FieldComparison
            before={records.find((r) => r.latest)?.content}
            after={revision.content}
          />
        )}
      </ActionDialog>
    </>
  );
}

export function PublicationQueue({
  code,
  doc,
}: {
  code: string;
  doc: Document;
}) {
  const states = useRevisionStates(code);
  const [onlyDrafts, setOnlyDrafts] = useState(true);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState(false);
  const [discarding, setDiscarding] = useState<Candidate>();
  const client = useQueryClient();
  useEffect(() => {
    setSelected([]);
  }, [code]);
  const title = (ref: string) =>
    ref === "curriculum"
      ? "Kurikulum és kapcsolatok"
      : ref === "vocabularies"
        ? "Szótárak"
        : (doc.entities.find((e) => `${e.type}/${e.id}` === ref)?.name ?? ref);
  const candidates = Object.entries(states.data?.data ?? {})
    .filter(
      ([, state]) =>
        !onlyDrafts || state.has_unpublished_changes || !state.live,
    )
    .map(([reference]) => ({ reference, name: title(reference) }));
  async function updated() {
    await client.invalidateQueries({ queryKey: ["curriculum", code] });
    setSelected([]);
  }
  return (
    <section className="space-y-4">
      <h1>Közzé nem tett módosítások</h1>
      <label className="flex items-center gap-2">
        <Input
          type="checkbox"
          checked={onlyDrafts}
          onChange={(e) => {
            setOnlyDrafts(e.target.checked);
            setSelected([]);
          }}
        />
        Csak közzé nem tett módosítások
      </label>
      {states.error && <p role="alert">{states.error.message}</p>}
      {states.isPending && <p>Betöltés…</p>}
      <Button
        disabled={!selected.length || !states.data}
        onClick={() => setDialog(true)}
      >
        Kiválasztott elemek közzététele
      </Button>
      {!candidates.length && !states.isPending && (
        <p>Nincs közzéteendő módosítás.</p>
      )}
      {candidates.map((c) => (
        <div
          className="flex flex-wrap items-center gap-3 border-b border-border py-2"
          key={c.reference}
        >
          <Input
            aria-label={`${c.name} kijelölése`}
            type="checkbox"
            checked={selected.includes(c.reference)}
            onChange={(e) =>
              setSelected((old) =>
                e.target.checked
                  ? [...old, c.reference]
                  : old.filter((ref) => ref !== c.reference),
              )
            }
          />
          <a
            href={
              base(code, true) +
              (c.reference.includes("/") ? c.reference + "/" : "?view=metadata")
            }
          >
            {c.name}
          </a>
          <PublicationBadge state={states.data?.data[c.reference]} />
          <RevisionHistory
            code={code}
            reference={c.reference}
            disabled={false}
            onUpdated={updated}
          />
          {states.data?.data[c.reference]?.live &&
            states.data.data[c.reference].has_unpublished_changes && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDiscarding(c)}
              >
                Piszkozat elvetése
              </Button>
            )}
        </div>
      ))}
      {dialog && states.data && (
        <PublishDialog
          code={code}
          initial={selected}
          candidates={candidates}
          done={updated}
          close={() => setDialog(false)}
        />
      )}
      {discarding && (
        <WithdrawDialog
          code={code}
          action="discard"
          items={[discarding]}
          done={updated}
          close={() => setDiscarding(undefined)}
        />
      )}
    </section>
  );
}
