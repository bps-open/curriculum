import { useState, type ReactNode } from "react";
import { ChevronDown, Pencil } from "lucide-react";
import {
  useLabels,
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  Field,
  Input,
  List,
  ListRow,
  SaveStatus,
  StatusBadge,
  type Density,
} from "../../src";

/** The same thing twice. The poor one is only to look at. */
function Pair({ title, text, good, bad }: { title: string; text: string; good: ReactNode; bad: ReactNode }) {
  const en = useLabels().language === "en";
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-lg font-semibold">{title}</h3>
      <p className="max-w-[65ch]">{text}</p>
      <div className="grid gap-x-8 gap-y-5 border-t pt-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          <span className="text-sm text-muted-foreground">{en ? "Like this" : "Így"}</span>
          {good}
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <span className="text-sm text-muted-foreground">{en ? "Not like this" : "Ne így"}</span>
          <div inert>{bad}</div>
        </div>
      </div>
    </section>
  );
}

function Saving() {
  const en = useLabels().language === "en";
  const [status, setStatus] = useState<"saved" | "saving">("saved");
  const [savedAt, setSavedAt] = useState(() => new Date());
  return (
    <div className="flex flex-col items-start gap-3">
      <SaveStatus status={status} savedAt={savedAt} />
      <Button
        variant="outline"
        disabled={status === "saving"}
        onClick={() => {
          setStatus("saving");
          setTimeout(() => {
            setSavedAt(new Date());
            setStatus("saved");
          }, 1000);
        }}
      >
        {en ? "Save again" : "Mentés újra"}
      </Button>
    </div>
  );
}

const Rows = ({ density, items }: { density: Density; items: string[] }) => (
  <div data-density={density}>
    <List className="border-y">
      {items.map((title) => (
        <ListRow key={title} className="min-h-[var(--row-h)] py-0 text-[length:var(--field-font)]" title={title} />
      ))}
    </List>
  </div>
);

export default function PrinciplesExample() {
  const en = useLabels().language === "en";
  const tasks = en
    ? ["Research plan", "Presentation", "Learning log"]
    : ["Kutatási terv", "Bemutató", "Tanulási napló"];
  const details = en
    ? "Six sessions of 45 minutes. Bring a notebook. The last session is in the garden."
    : "Hat foglalkozás, egyenként 45 perc. Hozzatok füzetet. Az utolsó alkalom a kertben lesz.";
  return (
    <div className="flex flex-col gap-12">
      <Pair
        title={en ? "One clear next step" : "Egyértelmű következő lépés"}
        text={en ? "One red button on a screen. Everything else is quieter." : "Egy képernyőn egy piros gomb van. Minden más halkabb."}
        good={
          <div className="flex flex-wrap gap-2">
            <Button>{en ? "Submit" : "Beadom"}</Button>
            <Button variant="outline">{en ? "Save as draft" : "Mentés piszkozatként"}</Button>
          </div>
        }
        bad={
          <div className="flex flex-wrap gap-2">
            <Button>{en ? "Submit" : "Beadás"}</Button>
            <Button>{en ? "Save" : "Mentés"}</Button>
            <Button>{en ? "Preview" : "Előnézet"}</Button>
          </div>
        }
      />
      <Pair
        title={en ? "Visible status" : "Látható állapot"}
        text={en ? "The page always tells what is happening and whether the work is safe." : "Az oldal mindig megmondja, mi történik, és biztonságban van-e a munka."}
        good={<Saving />}
        bad={
          <div className="flex flex-col items-start gap-3">
            <Button variant="outline">{en ? "Save" : "Mentés"}</Button>
            <p className="text-sm text-muted-foreground">
              {en ? "Nothing changes after the click." : "A kattintás után semmi nem változik."}
            </p>
          </div>
        }
      />
      <Pair
        title={en ? "Details when needed" : "Részletek, amikor kellenek"}
        text={en ? "First what the decision needs. The rest is one click away." : "Előbb az látszik, ami a döntéshez kell. A többi egy kattintásra van."}
        good={
          <Collapsible>
            <p className="font-semibold">{en ? "Example Emotions" : "Test Érzelmek"}</p>
            <p>{en ? "Starts on Monday" : "Hétfőn kezdődik"}</p>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="xs" className="group -ml-3.5">
                {en ? "Details" : "Részletek"}
                <ChevronDown aria-hidden className="group-data-[state=open]:rotate-180" />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent>{details}</CollapsibleContent>
          </Collapsible>
        }
        bad={
          <p>
            {en ? "Example Emotions. " : "Test Érzelmek. "}
            {details} {en ? "It starts on Monday at 9. The room is on the first floor." : "Hétfőn 9 órakor kezdődik. A terem az első emeleten van."}
          </p>
        }
      />
      <section className="flex flex-col gap-3">
        <h3 className="text-lg font-semibold">{en ? "Density for the task" : "A feladathoz illő sűrűség"}</h3>
        <p className="max-w-[65ch]">
          {en
            ? "Few things and large targets for a learner on a phone. More rows at once for staff at a desk."
            : "A diáknak telefonon kevés elem és nagy célpont kell. A munkatársnak íróasztalnál több sor egyszerre."}
        </p>
        <div className="grid gap-x-8 gap-y-5 border-t pt-4 sm:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            <span className="text-sm text-muted-foreground">{en ? "Learner" : "Diák"}</span>
            <Rows density="comfortable" items={tasks.slice(0, 2)} />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <span className="text-sm text-muted-foreground">{en ? "Staff" : "Munkatárs"}</span>
            <Rows density="admin" items={tasks} />
          </div>
        </div>
      </section>
      <Pair
        title={en ? "Meaning without colour" : "Jelentés szín nélkül"}
        text={en ? "Colour helps, but a word and an icon carry the meaning." : "A szín segít, de a jelentést szó és ikon hordozza."}
        good={
          <div className="flex flex-wrap gap-2">
            <StatusBadge tone="success">{en ? "Accepted" : "Elfogadva"}</StatusBadge>
            <StatusBadge tone="warning">{en ? "Expired" : "Lejárt"}</StatusBadge>
          </div>
        }
        bad={
          <div className="flex gap-4 py-1">
            <span className="size-4 rounded-full bg-success" />
            <span className="size-4 rounded-full bg-warning" />
          </div>
        }
      />
      <Pair
        title={en ? "Works by finger and by keyboard" : "Ujjal és billentyűzettel is"}
        text={en ? "On phones every target is 44 px. Tab reaches everything, and the focus shows." : "Telefonon minden célpont 44 px. Tabbal minden elérhető, és a fókusz látszik."}
        good={
          <Button variant="outline" className="self-start">
            <Pencil aria-hidden /> {en ? "Edit" : "Szerkesztés"}
          </Button>
        }
        bad={<Pencil aria-hidden className="size-3" />}
      />
      <Pair
        title={en ? "Errors that can be fixed" : "Javítható hiba"}
        text={en ? "The message stands where the mistake is, and says what to do." : "Az üzenet ott áll, ahol a hiba van, és megmondja a teendőt."}
        good={
          <Field label={en ? "Grade" : "Évfolyam"} error={en ? "Enter a number from 1 to 12." : "1 és 12 közötti számot írj."}>
            <Input defaultValue="90" />
          </Field>
        }
        bad={
          <div className="flex flex-col gap-2">
            <p className="text-destructive">{en ? "Invalid value (E-102)." : "Érvénytelen érték (E-102)."}</p>
            <Input defaultValue="90" tabIndex={-1} aria-label={en ? "Grade" : "Évfolyam"} />
          </div>
        }
      />
      <Pair
        title={en ? "Natural language" : "Természetes nyelv"}
        text={en ? "We write as we would say it to a colleague." : "Úgy írunk, ahogy egy kollégának mondanánk."}
        good={<p>{en ? "Unable to save. Try again." : "Nem sikerült menteni. Próbáld újra."}</p>}
        bad={<p>{en ? "The execution of the save operation was unsuccessful." : "A mentési művelet végrehajtása sikertelen volt."}</p>}
      />
    </div>
  );
}
