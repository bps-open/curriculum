import {
  Badge,
  Button,
  Field,
  ListEditor,
  type ListEditorEntry,
  type ListEditorItem,
  Select,
  Textarea,
} from "@bps/ui/react";
import { useEffect, useRef, useState } from "react";
import { contentHref } from "./model";
import { base } from "./router";
import {
  goalsOf,
  goalTypeName,
  goalTypes,
  goalUses,
  noStage,
  type Outcome,
  withField,
  withStage,
} from "./stage-goals";
import { type Document, newGoalId } from "./workflow-model";

type Row = ListEditorItem & { goal: Outcome; stage: string };
type Entries = ListEditorEntry<Row>[];

/** Adjacent goals with the same chapter title form one group. */
function toEntries(goals: Outcome[], stage: string): Entries {
  const entries: Entries = [];
  for (const goal of goals) {
    const row = { id: goal.id, title: goal.text, goal, stage };
    const last = entries.at(-1);
    if (!goal.chapter) entries.push(row);
    else if (last && "items" in last && last.title === goal.chapter)
      last.items.push(row);
    else
      entries.push({
        id: "chapter:" + goal.id,
        title: goal.chapter,
        items: [row],
      });
  }
  return entries;
}
const toRows = (entries: Entries): Row[] =>
  entries.flatMap((entry) =>
    ("items" in entry
      ? entry.items.map((row) => ({ row, chapter: entry.title }))
      : [{ row: entry, chapter: "" }]
    ).map(({ row, chapter }) => ({
      ...row,
      goal: withField({ ...row.goal, text: row.title }, "chapter", chapter),
    })),
  );

type Props = {
  code: string;
  strand: any;
  doc: Document;
  disabled: boolean;
  onChange: (change: (strand: any) => any) => void;
  /** An opened goal is not part of the document until it is finished. */
  onEditingChange?: (editing: boolean) => void;
  /** The published goal, to mark what changed since. */
  status?: (strand: string, goal: Outcome, stage: string) => string;
  /** Only this stage; every stage when it is missing. */
  only?: string;
  /** A goal id from the address. */
  focus?: string;
};

/** The goals of one strand: a list with chapters for every pedagogical stage. */
export function StageGoalList(props: Props) {
  const { doc, only, focus, onEditingChange } = props;
  const stages = Object.keys(doc.vocabularies.stages ?? {});
  const root = useRef<HTMLDivElement>(null);
  const open = useRef(new Set<string>());
  useEffect(() => {
    if (!focus) return;
    const row = root.current?.querySelector(
      `[data-entry="${CSS.escape(focus)}"]`,
    );
    row?.scrollIntoView?.({ block: "center" });
    row?.querySelector<HTMLElement>(":scope > button:last-child")?.focus();
  }, [focus]);
  useEffect(() => () => onEditingChange?.(false), [onEditingChange]);
  return (
    <div ref={root} className="flex flex-col gap-8">
      {[...stages, noStage]
        .filter((stage) => only === undefined || stage === only)
        .map((stage) => (
          <StageSection
            {...props}
            key={stage}
            stage={stage}
            order={stages}
            onEditingChange={(editing) => {
              if (editing) open.current.add(stage);
              else open.current.delete(stage);
              onEditingChange?.(open.current.size > 0);
            }}
          />
        ))}
    </div>
  );
}

function StageSection({
  code,
  strand,
  doc,
  disabled,
  onChange,
  onEditingChange,
  status,
  stage,
  order,
}: Props & { stage: string; order: string[] }) {
  const stages = doc.vocabularies.stages ?? {};
  const goals = goalsOf(strand, stage);
  // The list keeps its own value: empty chapters are not part of the document.
  const [entries, setEntries] = useState(() => toEntries(goals, stage));
  if (
    JSON.stringify(toRows(entries).map((row) => row.goal)) !==
    JSON.stringify(goals)
  )
    setEntries(toEntries(goals, stage));
  const group = strand.stageOutcomes?.find((s: any) => s.stage === stage);
  const parent = doc.entities.find(
    (e) => e.type === "strand" && e.subStrands?.includes(strand.id),
  );
  const parentSummary = parent?.stageOutcomes?.find(
    (s: any) => s.stage === stage,
  )?.summary;
  const title = stage ? stages[stage].name : "Átfogó célok, szakasz nélkül";
  const uses = (id: string) => goalUses(doc, `strand/${strand.id}#${id}`);
  const sentences = String(group?.summary ?? "")
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.trim() && !goals.some((goal) => goal.text === s));
  function change(next: Entries) {
    const rows = toRows(next);
    const moved = rows.filter((row) => row.stage !== stage);
    // The list offers undo only while it gets back the same value.
    setEntries(
      !moved.length ? next : next.flatMap<Entries[number]>((entry) =>
        "items" in entry
          ? [{ ...entry, items: entry.items.filter((r) => r.stage === stage) }]
          : entry.stage === stage
            ? [entry]
            : [],
      ),
    );
    onChange((old) => {
      let result = withStage(
        old,
        stage,
        { outcomes: rows.filter((r) => r.stage === stage).map((r) => r.goal) },
        order,
      );
      // The goal keeps its id, so links and module goals stay valid.
      for (const row of moved)
        result = withStage(
          result,
          row.stage,
          { outcomes: [...goalsOf(result, row.stage), row.goal] },
          order,
        );
      return result;
    });
  }
  return (
    <section aria-label={title} className="flex flex-col gap-3 border-t pt-4">
      <h2 className="text-lg font-semibold">
        {title}
        <span className="ml-2 text-sm font-normal text-muted-foreground">
          {stage && `${stages[stage].yearGroups.join("–")}. évfolyam · `}
          {goals.length} cél
        </span>
      </h2>
      {/* Native disabling covers every control of the list during a save. */}
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-3">
        {stage !== noStage && (
          <details>
            <summary>
              Szakasz-irányelv{group?.summary ? "" : " (még nincs)"}
            </summary>
            <div className="flex flex-col gap-3 pt-2">
              {parent && parentSummary && (
                <div className="text-sm">
                  <p className="font-semibold">
                    A szülő irányelve ehhez a szakaszhoz
                  </p>
                  <p className="whitespace-pre-line">{parentSummary}</p>
                  <a
                    className="text-link"
                    href={contentHref(
                      base(code, true),
                      "strand/" + parent.id,
                      "?view=plan",
                    )}
                  >
                    Szerkesztés itt: {parent.name}
                  </a>
                </div>
              )}
              <Textarea
                rows={3}
                aria-label={"Szakasz-irányelv: " + title}
                value={group?.summary ?? ""}
                placeholder="Mit tud a gyerek a szakasz végére ezen a területen?"
                onChange={(e) => {
                  const summary = e.target.value;
                  onChange((old) => withStage(old, stage, { summary }, order));
                }}
              />
              {sentences.length > 0 && (
                <details>
                  <summary>Emelj ki célokat az irányelvből</summary>
                  <ul>
                    {sentences.map((sentence, index) => (
                      <li
                        key={index}
                        className="flex items-start justify-between gap-3 py-2 text-sm"
                      >
                        {sentence}
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            const id = newGoalId();
                            onChange((old) =>
                              withStage(
                                old,
                                stage,
                                {
                                  outcomes: [
                                    ...goalsOf(old, stage),
                                    { id, text: sentence },
                                  ],
                                },
                                order,
                              ),
                            );
                          }}
                        >
                          Felveszem célként
                        </Button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </details>
        )}
        <ListEditor<Row>
          label={"Célok: " + title}
          value={entries}
          onChange={change}
          onEditingChange={onEditingChange}
          addLabel="Új cél"
          createItem={() => {
            const id = newGoalId();
            return { id, title: "", goal: { id, text: "" }, stage };
          }}
          groups={{
            addLabel: "Új fejezet",
            createId: () => "chapter:" + crypto.randomUUID(),
          }}
          keepReason={(row) =>
            uses(row.id).length
              ? "Amíg más cél épít rá, nem törölhető."
              : undefined
          }
          renderMeta={(row) => {
            const state = status?.(strand.id, row.goal, stage);
            return (
              <>
                {state && <Badge>{state}</Badge>}
                {goalTypeName(row.goal["x-bps-goalType"]) || "+ Célfajta"}
              </>
            );
          }}
          renderDetails={(row, update) => {
            const set = (field: string, value: string) =>
              update({ ...row, goal: withField(row.goal, field, value) });
            const users = uses(row.id);
            return (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Célfajta" optional>
                  <Select
                    value={row.goal["x-bps-goalType"] ?? ""}
                    onChange={(e) => set("x-bps-goalType", e.target.value)}
                  >
                    <option value="">Nincs megadva</option>
                    {goalTypes.map((type) => (
                      <option key={type.id} value={type.id}>
                        {type.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Pedagógiai szakasz">
                  <Select
                    value={row.stage}
                    onChange={(e) => update({ ...row, stage: e.target.value })}
                  >
                    <option value={noStage}>Szakasz nélkül</option>
                    {order.map((key) => (
                      <option key={key} value={key}>
                        {stages[key].name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field
                  className="sm:col-span-2"
                  label="Megjegyzés (csak a szerkesztők látják)"
                  optional
                >
                  <Textarea
                    rows={2}
                    value={row.goal["x-bps-note"] ?? ""}
                    onChange={(e) => set("x-bps-note", e.target.value)}
                  />
                </Field>
                <div className="text-sm sm:col-span-2">
                  <p className="font-semibold">Erre a célra épít</p>
                  {users.length ? (
                    <ul>
                      {users.map(({ owner, outcome }) => (
                        <li key={owner.type + owner.id + outcome.id}>
                          <a
                            className="text-link"
                            href={contentHref(
                              base(code, true),
                              `${owner.type}/${owner.id}#${outcome.id}`,
                              "",
                            )}
                          >
                            {owner.name}
                          </a>
                          : {outcome.text}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p>Még egy modul vagy más elem sem.</p>
                  )}
                </div>
              </div>
            );
          }}
        />
      </fieldset>
    </section>
  );
}
