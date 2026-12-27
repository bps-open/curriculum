import {
  Badge,
  Button,
  Field,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@bps/ui/react";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ChapterField, ChapterTitle, GoalTypeField } from "./OutcomeChapter";
import { ChapterEditor } from "./ChapterEditor";
import { contentHref } from "./model";
import { ownedOutcomes } from "./outcome-context";
import { base, useLocation } from "./router";
import { type Choice, SchemaField } from "./SchemaForm";
import {
  goalsOf,
  incompleteGoals,
  moveGoal,
  nextGoalId,
  noStage,
  type Outcome,
  withStage,
} from "./stage-goals";
import type { Document, Entity } from "./workflow-model";

/** Stage goals, the text for teachers and the full record of one level of the tree. */
export function StrandEditor({
  code,
  strand,
  doc,
  defs,
  properties,
  choices,
  usedIds,
  disabled,
  onChange,
  form,
}: {
  code: string;
  strand: any;
  doc: Document;
  defs: any;
  properties: any;
  choices: Choice[];
  /** Every goal id this strand has ever had; a withdrawn one cannot return. */
  usedIds: string[];
  disabled: boolean;
  onChange: (change: (strand: any) => any) => void;
  form: ReactNode;
}) {
  const { fragment } = useLocation();
  const stages = doc.vocabularies.stages ?? {};
  const order = Object.keys(stages);
  const linked = [noStage, ...order].find((key) =>
    goalsOf(strand, key).some((goal) => goal.id === fragment),
  );
  const [stage, setStage] = useState(
    () =>
      linked ??
      order.find((key) => goalsOf(strand, key).length) ??
      (strand.outcomes?.length ? noStage : (order[0] ?? noStage)),
  );
  const [picked, setPicked] = useState(linked === undefined ? "" : fragment);
  const goals = goalsOf(strand, stage);
  const goal = goals.find((g) => g.id === picked) ?? goals[0];
  const incomplete = new Set(incompleteGoals(strand).map((g) => g.id));
  const group = strand.stageOutcomes?.find((s: any) => s.stage === stage);
  const parent = doc.entities.find(
    (e) => e.type === "strand" && e.subStrands?.includes(strand.id),
  );
  const parentSummary = parent?.stageOutcomes?.find(
    (s: any) => s.stage === stage,
  )?.summary;
  const setGoals = (change: (goals: Outcome[]) => Outcome[]) =>
    onChange((old) =>
      withStage(old, stage, { outcomes: change(goalsOf(old, stage)) }, order),
    );
  const reservedIds = [...usedIds, ...ownedOutcomes(strand).map((g) => g.id)];
  const protectedIds = new Set<string>();
  const prefix = "strand/" + strand.id + "#";
  for (const owner of doc.entities)
    for (const outcome of ownedOutcomes(owner))
      for (const ref of outcome.supports ?? [])
        if (ref.startsWith(prefix)) protectedIds.add(ref.slice(prefix.length));

  function add() {
    const id = nextGoalId(reservedIds);
    setGoals((old) => [...old, { id, text: "" }]);
    setPicked(id);
  }
  return (
    <Tabs defaultValue={linked === undefined ? "text" : "goals"}>
      <TabsList aria-label="Az elem részei">
        <TabsTrigger value="text">Leírás a tanároknak</TabsTrigger>
        <TabsTrigger value="goals">Szakaszcélok</TabsTrigger>
        <TabsTrigger value="record">Minden mező</TabsTrigger>
      </TabsList>
      <TabsContent value="goals" className="flex flex-col gap-4">
        <Tabs
          value={stage || "none"}
          onValueChange={(value) =>
            setStage(value === "none" ? noStage : value)
          }
        >
          <TabsList aria-label="Pedagógiai szakasz">
            {[noStage, ...order].map((key) => (
              <TabsTrigger key={key} value={key || "none"}>
                {key ? stages[key].name : "Szakasz nélkül"} (
                {goalsOf(strand, key).length})
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent
            value={stage || "none"}
            className="flex flex-col gap-4"
            // The heading row and the goals must not be one more tab stop.
            tabIndex={-1}
          >
            {stage !== noStage && (
              <>
                {parent && parentSummary && (
                  <details>
                    <summary>A szülő irányelve ehhez a szakaszhoz</summary>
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
                  </details>
                )}
                <Field className="field">
                  <span>Szakasz-irányelv</span>
                  <Textarea
                    rows={3}
                    disabled={disabled}
                    value={group?.summary ?? ""}
                    placeholder="Mit tud a gyerek a szakasz végére ezen a területen?"
                    onChange={(e) => {
                      const summary = e.target.value;
                      onChange((old) =>
                        withStage(old, stage, { summary }, order),
                      );
                    }}
                  />
                </Field>
              </>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Célok</h2>
              <ChapterEditor
                goals={goals}
                disabled={disabled}
                usedIds={reservedIds}
                defs={defs}
                protectedIds={protectedIds}
                onApply={(next) => setGoals(() => next)}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                onClick={add}
              >
                <Plus size={16} aria-hidden />
                Új szakaszcél
              </Button>
            </div>
            {!goal ? (
              <p>Ebben a szakaszban még nincs cél.</p>
            ) : (
              <div className="goal-workspace">
                <ol aria-label="Célok">
                  {goals.map((g, index) => (
                    <li key={g.id}>
                      <ChapterTitle goals={goals} index={index} />
                      <button
                        type="button"
                        className="goal-row"
                        aria-pressed={g.id === goal.id}
                        onClick={() => setPicked(g.id)}
                      >
                        <span className="flex-1">
                          {g.text || "Új cél, még nincs szövege"}
                        </span>
                        {incomplete.has(g.id) && <Badge>Hiányos</Badge>}
                      </button>
                    </li>
                  ))}
                </ol>
                <GoalPanel
                  key={goal.id}
                  code={code}
                  reference={`strand/${strand.id}#${goal.id}`}
                  goal={goal}
                  goals={goals}
                  doc={doc}
                  defs={defs}
                  disabled={disabled}
                  first={goals[0].id === goal.id}
                  last={goals.at(-1)!.id === goal.id}
                  stage={stage}
                  stages={stages}
                  onChange={(next) =>
                    setGoals((old) =>
                      old.map((g) => (g.id === goal.id ? next : g)),
                    )
                  }
                  move={(by) =>
                    setGoals((old) => {
                      const at = old.findIndex((g) => g.id === goal.id);
                      const next = [...old];
                      [next[at], next[at + by]] = [next[at + by], next[at]];
                      return next;
                    })
                  }
                  toStage={(to) => {
                    onChange((old) => moveGoal(old, goal.id, stage, to, order));
                    setStage(to);
                    setPicked(goal.id);
                  }}
                  remove={() =>
                    setGoals((old) => old.filter((g) => g.id !== goal.id))
                  }
                />
              </div>
            )}
          </TabsContent>
        </Tabs>
      </TabsContent>
      <TabsContent value="text" className="flex flex-col gap-4">
        {["summary", "body"].map((key) => (
          <SchemaField
            key={key}
            label={key === "body" ? "Leírás" : "Összefoglaló"}
            field={key}
            schema={properties[key] ?? { type: "string" }}
            defs={defs}
            value={strand[key]}
            choices={choices}
            disabled={disabled}
            onChange={(value) => onChange((old) => ({ ...old, [key]: value }))}
          />
        ))}
      </TabsContent>
      <TabsContent value="record">{form}</TabsContent>
    </Tabs>
  );
}

function GoalPanel({
  code,
  reference,
  goal,
  goals,
  doc,
  defs,
  disabled,
  first,
  last,
  stage,
  stages,
  onChange,
  move,
  toStage,
  remove,
}: {
  code: string;
  reference: string;
  goal: Outcome;
  goals: Outcome[];
  doc: Document;
  defs: any;
  disabled: boolean;
  first: boolean;
  last: boolean;
  stage: string;
  stages: Record<string, any>;
  onChange: (goal: Outcome) => void;
  move: (by: number) => void;
  toStage: (stage: string) => void;
  remove: () => void;
}) {
  const uses = doc.entities.flatMap((owner: Entity) =>
    ownedOutcomes(owner)
      .filter((o) => o.supports?.includes(reference))
      .map((o) => ({ owner, outcome: o })),
  );
  return (
    <section aria-label="Kijelölt cél" className="goal-panel">
      <p className="text-xs text-muted-foreground">{reference}</p>
      <ChapterField
        goal={goal}
        goals={goals}
        disabled={disabled}
        onChange={onChange}
      />
      <Field className="field">
        <span>Cél</span>
        <Textarea
          rows={3}
          disabled={disabled}
          value={goal.text}
          onChange={(e) => onChange({ ...goal, text: e.target.value })}
        />
      </Field>
      <GoalTypeField
        goal={goal}
        defs={defs}
        disabled={disabled}
        onChange={onChange}
      />
      <Field className="field">
        <span>Pedagógiai szakasz</span>
        <Select
          disabled={disabled}
          value={stage}
          onChange={(e) => toStage(e.target.value)}
        >
          <option value={noStage}>Szakasz nélkül</option>
          {Object.entries(stages).map(([key, value]) => (
            <option key={key} value={key}>
              {value.name}
            </option>
          ))}
        </Select>
      </Field>
      <div>
        <h3 className="text-sm font-semibold">Erre a célra épít</h3>
        {uses.length ? (
          <ul className="text-sm">
            {uses.map(({ owner, outcome }) => (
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
          <p className="text-sm">Még egy modul vagy más elem sem.</p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Cél feljebb"
          disabled={disabled || first}
          onClick={() => move(-1)}
        >
          <ArrowUp size={16} aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Cél lejjebb"
          disabled={disabled || last}
          onClick={() => move(1)}
        >
          <ArrowDown size={16} aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled || uses.length > 0}
          onClick={remove}
        >
          Cél törlése
        </Button>
        {uses.length > 0 && (
          <p className="text-sm">Amíg más cél épít rá, nem törölhető.</p>
        )}
      </div>
    </section>
  );
}
