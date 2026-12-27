import { useRef, useState } from "react";
import {
  Button,
  Checkbox,
  Field,
  Input,
  ListEditor,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  useLabels,
  type ListEditorEntry,
  type ListEditorItem,
} from "../../src";

type Task = ListEditorItem & { done: boolean; owner: string; due: string; notes: string };
type Goal = ListEditorItem & { kind: string; level?: string; notes?: string };

function Tasks() {
  const counter = useRef(0);
  const newId = () => "new-" + ++counter.current;
  const en = useLabels().language === "en";
  const [rows, setRows] = useState<ListEditorEntry<Task>[]>([
    {
      id: "a",
      title: en ? "Agree on a date with the team" : "Időpontot egyeztetni a csapattal",
      done: true,
      owner: en ? "Dori" : "Dóri",
      due: "",
      notes: "",
    },
    {
      id: "b",
      title: en ? "Estimate the cost of the trip" : "Összeírni a kirándulás költségeit",
      done: false,
      owner: en ? "Aron" : "Áron",
      due: "",
      notes: en ? "Travel, tickets and lunch" : "Utazás, belépők, közös ebéd",
    },
    {
      id: "c",
      title: en ? "Send the itinerary to families" : "Elküldeni a programot a családoknak",
      done: false,
      owner: en ? "Julia" : "Júlia",
      due: "",
      notes: "",
    },
  ]);
  const add = en ? "New task" : "Új feladat";
  return (
    <>
      <h3 className="mb-4 text-xl font-bold">{en ? "Class trip" : "Osztálykirándulás"}</h3>
      <ListEditor<Task>
        label={en ? "Tasks" : "Feladatok"}
        value={rows}
        onChange={setRows}
        addLabel={add}
        createItem={() => ({
          id: newId(),
          title: "",
          done: false,
          owner: "",
          due: "",
          notes: "",
        })}
        renderLeading={(task, update) => (
          <Checkbox
            aria-label={task.title}
            checked={task.done}
            onCheckedChange={(done) => update({ ...task, done: done === true })}
          />
        )}
        renderMeta={(task) => [task.owner, task.due].filter(Boolean).join(" · ")}
        renderDetails={(task, update) => (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label={en ? "Owner" : "Felelős"} optional>
                <Input value={task.owner} onChange={(e) => update({ ...task, owner: e.target.value })} />
              </Field>
              <Field label={en ? "Due date" : "Határidő"} optional>
                <Input
                  type="date"
                  value={task.due}
                  onChange={(e) => update({ ...task, due: e.target.value })}
                />
              </Field>
            </div>
            <Field label={en ? "Notes" : "Megjegyzés"} optional>
              <Textarea
                rows={2}
                value={task.notes}
                onChange={(e) => update({ ...task, notes: e.target.value })}
              />
            </Field>
          </>
        )}
      />
    </>
  );
}

function Goals() {
  const counter = useRef(0);
  const newId = () => "new-" + ++counter.current;
  const en = useLabels().language === "en";
  const kinds = en
    ? ["Understanding", "Skill", "Practice", "Habit", "Attitude", "Encounter"]
    : ["Megértés", "Készség", "Gyakorlás", "Szokás", "Attitűd", "Találkozás"];
  const [rows, setRows] = useState<ListEditorEntry<Goal>[]>([
    {
      id: "self",
      title: en ? "Recognising feelings" : "Saját érzések felismerése",
      items: [
        {
          id: "1",
          title: en ? "Notices when their body tenses up." : "Észreveszi, ha megfeszül a teste.",
          kind: kinds[0],
        },
        {
          id: "2",
          title: en ? "Names their feelings during a conflict." : "Megnevezi, mit érez egy konfliktusban.",
          kind: kinds[1],
          level: "independent",
        },
      ],
    },
    {
      id: "others",
      title: en ? "Listening to others" : "Figyelem a másikra",
      items: [
        {
          id: "3",
          title: en ? "Listens to a peer before answering." : "Végighallgatja a társát, mielőtt válaszol.",
          kind: kinds[3],
        },
        {
          id: "4",
          title: en ? "Practises asking questions in pairs." : "Párokban gyakorolja a visszakérdezést.",
          kind: kinds[2],
        },
      ],
    },
  ]);
  const [result, setResult] = useState("");
  const [editing, setEditing] = useState(false);
  const title = en ? "Module goals" : "Modulcélok";
  function save() {
    const empty = rows.find((row) => "items" in row && !row.items.length);
    if (empty)
      setResult(
        (en
          ? "Add a goal to the empty chapter or remove it: "
          : "Adj célt az üres fejezethez, vagy töröld: ") + empty.title,
      );
    else setResult(en ? "Saved in this example." : "A mintában elmentve.");
  }
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold">{title}</h3>
        <Button type="button" size="sm" disabled={editing} onClick={save}>
          {en ? "Save" : "Mentés"}
        </Button>
      </div>
      {result && (
        <p className="my-2 rounded-sm bg-muted p-3 text-sm" role="status">
          {result}
        </p>
      )}
      <ListEditor<Goal>
        onEditingChange={setEditing}
        label={title}
        value={rows}
        onChange={(next) => {
          setRows(next);
          setResult("");
        }}
        addLabel={en ? "New goal" : "Új cél"}
        createItem={() => ({ id: newId(), title: "", kind: "" })}
        groups={{ addLabel: en ? "New chapter" : "Új fejezet", createId: newId }}
        renderMeta={(goal) => goal.kind || (en ? "+ Type" : "+ Célfajta")}
        renderDetails={(goal, update) => (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={en ? "Goal type" : "Célfajta"} optional>
              <Select value={goal.kind} onChange={(e) => update({ ...goal, kind: e.target.value })}>
                <option value="">{en ? "Unspecified" : "Nincs megadva"}</option>
                {kinds.map((kind) => (
                  <option key={kind}>{kind}</option>
                ))}
              </Select>
            </Field>
            {goal.kind === kinds[1] && (
              <Field label={en ? "Expected level" : "Elvárt fokozat"}>
                <Select
                  value={goal.level ?? "guided"}
                  onChange={(e) => update({ ...goal, level: e.target.value })}
                >
                  <option value="guided">{en ? "With guidance" : "Segítséggel"}</option>
                  <option value="independent">{en ? "Independently" : "Önállóan"}</option>
                </Select>
              </Field>
            )}
            <Field className="sm:col-span-2" label={en ? "Notes" : "Megjegyzés"} optional>
              <Textarea
                rows={2}
                value={goal.notes ?? ""}
                onChange={(e) => update({ ...goal, notes: e.target.value })}
              />
            </Field>
          </div>
        )}
      />
    </>
  );
}

export default function ListEditorExample() {
  const en = useLabels().language === "en";
  return (
    <Tabs defaultValue="tasks" className="min-w-0">
      <TabsList className="self-start" aria-label={en ? "Examples" : "Példák"}>
        <TabsTrigger value="tasks">{en ? "Tasks" : "Feladatlista"}</TabsTrigger>
        <TabsTrigger value="goals">{en ? "Chapters" : "Fejezetes célok"}</TabsTrigger>
      </TabsList>
      <TabsContent forceMount value="tasks" className="data-[state=inactive]:hidden">
        <Tasks />
      </TabsContent>
      <TabsContent forceMount value="goals" className="data-[state=inactive]:hidden">
        <Goals />
      </TabsContent>
    </Tabs>
  );
}
