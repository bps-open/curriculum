import {
  Button,
  ListEditor,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  type ListEditorEntry,
} from "@bps/ui/react";
import { ListTree } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { GoalTypeField, goalTypeLabel } from "./OutcomeChapter";
import { nextGoalId, type Outcome } from "./stage-goals";

type GoalRow = { id: string; title: string; goal: Outcome };
type Entry = ListEditorEntry<GoalRow>;
type Props = {
  goals: Outcome[];
  usedIds?: string[];
  defs?: Record<string, any>;
  createId?: () => string;
  disabled?: boolean;
  protectedIds?: Set<string>;
  onApply: (goals: Outcome[]) => void;
  details?: (goal: Outcome, update: (next: Outcome) => void) => ReactNode;
};

// A heading has no curriculum ID. Equal titles separated by a loose goal
// are separate runs, even when the text of those titles is identical.
function chapterRows(goals: Outcome[]): Entry[] {
  const rows: Entry[] = [];
  for (const goal of goals) {
    const item = { id: goal.id, title: goal.text ?? "", goal };
    const prev = rows.at(-1);
    if (!goal.chapter) rows.push(item);
    else if (prev && "items" in prev && prev.title === goal.chapter)
      prev.items.push(item);
    else rows.push({ id: "#" + goal.id, title: goal.chapter, items: [item] });
  }
  return rows;
}

function chapterGoals(rows: Entry[]): Outcome[] {
  function unwrap({ goal, title }: GoalRow, chapter?: string) {
    const next = { ...goal, text: title };
    if (chapter) next.chapter = chapter;
    else delete next.chapter;
    return next;
  }
  return rows.flatMap((row) =>
    "items" in row
      ? row.items.map((item) => unwrap(item, row.title))
      : [unwrap(row)],
  );
}

export function ChapterEditor(props: Props) {
  const [open, setOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [editing, setEditing] = useState(false);
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (
          !next &&
          (dirty || editing) &&
          !window.confirm("Elveted a fejezetekben végzett módosításokat?")
        )
          return;
        setDirty(false);
        setEditing(false);
        setOpen(next);
      }}
    >
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={props.disabled}
        >
          <ListTree aria-hidden className="size-4" />
          Fejezetek és sorrend
        </Button>
      </SheetTrigger>
      <SheetContent
        className="sm:max-w-3xl"
        onEscapeKeyDown={(event) => {
          if (editing) event.preventDefault();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
      >
        <SheetHeader>
          <SheetTitle>Fejezetek és sorrend</SheetTitle>
          <SheetDescription>
            A hat pontra kattintva több célt is kijelölhetsz. A fejezet a
            címénél fogva a céljaival együtt mozgatható.
          </SheetDescription>
        </SheetHeader>
        <ChapterDraft
          {...props}
          editing={editing}
          setEditing={setEditing}
          onDirty={setDirty}
          onApply={(next) => {
            props.onApply(next);
            setOpen(false);
            setDirty(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}

function ChapterDraft({
  goals,
  usedIds = [],
  protectedIds,
  defs = {},
  createId,
  disabled,
  onDirty,
  editing,
  setEditing,
  onApply,
  details,
}: Props & {
  onDirty: (dirty: boolean) => void;
  editing: boolean;
  setEditing: (next: boolean) => void;
}) {
  const [rows, setRows] = useState(() => chapterRows(goals));
  const [error, setError] = useState("");
  const reserved = useRef(
    new Set([...usedIds, ...goals.map((goal) => goal.id)]),
  );
  const groupId = useRef(0);
  function createItem(): GoalRow {
    const id = createId?.() ?? nextGoalId([...reserved.current]);
    reserved.current.add(id);
    return { id, title: "", goal: { id, text: "" } };
  }
  function apply() {
    const empty = rows.find((row) => "items" in row && !row.items.length);
    if (empty) {
      setError(
        "Adj célt az üres fejezethez, vagy töröld a fejezetet: " + empty.title,
      );
      return;
    }
    const next = chapterGoals(rows);
    const linked = goals.find(
      (g) => protectedIds?.has(g.id) && !next.some((item) => item.id === g.id),
    );
    if (linked) {
      setError(
        "Más cél épít erre, ezért nem törölhető: " +
          linked.text +
          " Használd a visszavonást.",
      );
      return;
    }
    onApply(next);
  }

  return (
    <>
      <SheetBody>
        <ListEditor<GoalRow>
          label="Célok és fejezetek"
          value={rows}
          onChange={(next) => {
            setRows(next);
            setError("");
            onDirty(true);
          }}
          onEditingChange={setEditing}
          addLabel="Új cél"
          createItem={createItem}
          groups={{
            addLabel: "Új fejezet",
            createId: () => "chapter:" + ++groupId.current,
          }}
          renderMeta={({ goal }) => {
            const kind = goal["x-bps-goalType"] ?? goal["x-bps-goal"]?.type;
            return kind ? goalTypeLabel(kind, defs) : null;
          }}
          renderDetails={(item, change) => {
            const update = (goal: Outcome) => change({ ...item, goal });
            return details ? (
              details(item.goal, update)
            ) : (
              <GoalTypeField goal={item.goal} defs={defs} onChange={update} />
            );
          }}
        />
      </SheetBody>
      <SheetFooter className="flex-wrap items-center">
        {error && (
          <p
            role="alert"
            className="min-w-0 flex-1 text-sm text-destructive [overflow-wrap:anywhere]"
          >
            {error}
          </p>
        )}
        {editing && (
          <p className="mr-auto text-sm text-muted-foreground">
            Az üres sorból az Esc billentyűvel léphetsz ki.
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          disabled={editing || disabled}
          onClick={apply}
        >
          Átvétel a piszkozatba
        </Button>
      </SheetFooter>
    </>
  );
}
