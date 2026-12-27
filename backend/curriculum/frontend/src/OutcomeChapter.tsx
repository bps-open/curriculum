import { Field, Input, Select } from "@bps/ui/react";
import { Fragment, type ReactNode, useId } from "react";
import type { Outcome } from "./stage-goals";

import terminology from "./glossary.generated.json";

export function goalTypeLabel(type: string, defs: Record<string, any>) {
  return (
    defs[type]?.["x-hu"]?.label ??
    terminology.terms.find((term) => term.id === type)?.hu ??
    type
  );
}

const goalTypes = [
  "Understand",
  "CanDo",
  "Practice",
  "Habit",
  "Attitude",
  "Encounter",
];

export function GoalTypeField({
  goal,
  defs = {},
  disabled,
  onChange,
}: {
  goal: Outcome;
  defs?: Record<string, any>;
  disabled?: boolean;
  onChange: (goal: Outcome) => void;
}) {
  return (
    <Field className="field">
      <span>Célfajta</span>
      <Select
        disabled={disabled}
        value={goal["x-bps-goalType"] ?? ""}
        onChange={(e) => {
          const next: Outcome = { ...goal, "x-bps-goalType": e.target.value };
          if (!e.target.value) delete next["x-bps-goalType"];
          onChange(next);
        }}
      >
        <option value="">Nincs megadva</option>
        {goalTypes.map((type) => (
          <option key={type} value={type}>
            {goalTypeLabel(type, defs)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function ChapterField({
  goal,
  goals,
  disabled,
  onChange,
}: {
  goal: Outcome;
  goals: Outcome[];
  disabled?: boolean;
  onChange: (goal: Outcome) => void;
}) {
  const list = useId();
  const titles = new Set(goals.map((g) => g.chapter).filter(Boolean));
  return (
    <Field className="field">
      <span>Fejezetcím</span>
      <Input
        list={list}
        placeholder="Cím megadása vagy kiválasztása"
        disabled={disabled}
        value={goal.chapter ?? ""}
        onChange={(event) => {
          const next = { ...goal };
          const title = event.target.value;
          if (title.trim()) next.chapter = title;
          else delete next.chapter;
          onChange(next);
        }}
      />
      <datalist id={list}>
        {[...titles].map((title) => (
          <option key={title} value={title} />
        ))}
      </datalist>
    </Field>
  );
}

export function ChapterTitle({
  goals,
  index,
}: {
  goals: Outcome[];
  index: number;
}) {
  const title = goals[index].chapter;
  if (!title || title === goals[index - 1]?.chapter) return null;
  return <h3 className="mt-3 mb-2 text-base font-semibold">{title}</h3>;
}

/** Keep the authored order, including unlabelled goals between chapters. */
export function ChapterList({
  goals,
  children,
  className,
  heading: Heading = "h3",
}: {
  goals: Outcome[];
  children: (goal: Outcome) => ReactNode;
  className?: string;
  heading?: "h3" | "h4";
}) {
  const groups: { title?: string; items: Outcome[] }[] = [];
  for (const goal of goals) {
    const last = groups.at(-1);
    if (last && last.title === goal.chapter) last.items.push(goal);
    else groups.push({ title: goal.chapter, items: [goal] });
  }
  return groups.map(({ title, items }) => (
    <Fragment key={items[0].id}>
      {title && <Heading>{title}</Heading>}
      <ul className={className}>{items.map(children)}</ul>
    </Fragment>
  ));
}
