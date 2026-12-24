import { useEffect, useState } from "react";
import {
  ActionDialog,
  Badge,
  Button,
  Field,
  Input,
  Select,
  Textarea,
} from "@bps/ui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  publishDrafts,
  revisionHistory,
  revisionStates,
  write,
  type PublicationAudience,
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
    <span className="inline-flex flex-wrap gap-2">
      <Badge variant={state.live ? "success" : "warning"}>
        {state.live
          ? `Közzétéve · ${state.visibility === "public" ? "Nyilvános" : "Belső"}`
          : "Piszkozat"}
      </Badge>
      {state.live && state.has_unpublished_changes && (
        <Badge variant="warning">Mentett, még nem közzétett módosítások</Badge>
      )}
    </span>
  );
}

type Candidate = { reference: string; name: string };
export function PublishDialog({
  code,
  revision,
  initial,
  candidates,
  audience,
  close,
  done,
}: {
  code: string;
  revision: number;
  initial: string[];
  candidates: Candidate[];
  audience: PublicationAudience;
  close: () => void;
  done: () => Promise<void>;
}) {
  const [selected, setSelected] = useState(initial);
  const [visibility, setVisibility] = useState(audience);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const plan = useQuery({
    queryKey: ["publish-plan", code, revision, selected, visibility],
    queryFn: () =>
      publishDrafts(code, revision, selected, visibility, "", true),
    enabled: !!selected.length,
    retry: false,
    staleTime: 0,
  });
  const names = new Map(candidates.map((c) => [c.reference, c.name]));
  async function confirm() {
    setPending(true);
    setError("");
    try {
      await publishDrafts(code, revision, selected, visibility, message, false);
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
      title="Közzététel"
      description="A mentett piszkozatok és a szükséges függőségeik egyszerre válnak olvashatóvá."
      confirmLabel="Közzététel"
      pending={pending}
      confirmDisabled={
        !plan.data ||
        plan.isFetching ||
        !selected.length ||
        !!plan.error ||
        !!plan.data.data.errors.length
      }
      error={error || plan.error?.message}
      onConfirm={() => void confirm()}
    >
      <Field>
        Közönség
        <Select
          value={visibility}
          onChange={(e) => setVisibility(e.target.value as PublicationAudience)}
        >
          <option value="internal">Belső közzététel</option>
          <option value="public">Nyilvános közzététel</option>
        </Select>
      </Field>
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
            checked={selected.includes(candidate.reference)}
            onChange={(e) =>
              setSelected((old) =>
                e.target.checked
                  ? [...old, candidate.reference]
                  : old.filter((ref) => ref !== candidate.reference),
              )
            }
          />
          <span>{candidate.name}</span>
        </label>
      ))}
      {plan.isFetching && <p role="status">Függőségek ellenőrzése…</p>}
      {!!plan.data?.data.dependencies.length && (
        <div>
          <h3>Együtt szükséges közzétenni</h3>
          <ul>
            {plan.data.data.dependencies.map((ref) => (
              <li key={ref}>{names.get(ref) ?? ref}</li>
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
      <Field>
        Megjegyzés (opcionális)
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </Field>
      {selected.map((ref) => (
        <RevisionComparison key={ref} code={code} reference={ref} />
      ))}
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
}: {
  code: string;
  reference: string;
}) {
  const history = useQuery({
    queryKey: ["curriculum", code, "revisions", reference],
    queryFn: () => revisionHistory(code, reference),
  });
  const records = history.data?.data ?? [];
  return (
    <details>
      <summary>Módosítások: {reference}</summary>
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
export function RevisionHistory({
  code,
  reference,
  disabled,
  onUpdated,
}: {
  code: string;
  reference: string;
  disabled: boolean;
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
    if (
      !history.data ||
      !window.confirm("A kiválasztott változatból új piszkozatot készítesz?")
    )
      return;
    setPending(true);
    setError("");
    try {
      await write(
        `${code}/revisions/${id}/restore/`,
        "POST",
        history.data.revision,
        {},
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
        onClick={() => setOpen(true)}
      >
        Előzmények
      </Button>
      <ActionDialog
        open={open}
        onOpenChange={setOpen}
        title="Revíziók"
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
            {actionLabels[r.action] ?? r.action} ·{" "}
            {new Date(r.created_at).toLocaleString("hu-HU")} · {r.author}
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
  const [error, setError] = useState("");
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
  async function discard(reference: string) {
    if (!states.data || !window.confirm("Elveted a mentett piszkozatot?"))
      return;
    setError("");
    try {
      await write(`${code}/discard/`, "POST", states.data.revision, {
        references: [reference],
      });
      await updated();
    } catch (e) {
      setError((e as Error).message);
    }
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
      {(error || states.error) && (
        <p role="alert">{error || states.error?.message}</p>
      )}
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
          {states.data?.data[c.reference]?.live_revision &&
            states.data.data[c.reference].has_unpublished_changes && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void discard(c.reference)}
              >
                Piszkozat elvetése
              </Button>
            )}
        </div>
      ))}
      {dialog && states.data && (
        <PublishDialog
          code={code}
          revision={states.data.revision}
          initial={selected}
          candidates={candidates}
          audience={
            selected.some(
              (ref) => states.data!.data[ref]?.visibility === "internal",
            )
              ? "internal"
              : "public"
          }
          done={updated}
          close={() => setDialog(false)}
        />
      )}
    </section>
  );
}
