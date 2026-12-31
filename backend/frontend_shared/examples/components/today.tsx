import { useState } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDashed,
  Clock3,
  MessageCircle,
  PencilLine,
  Send,
  Shapes,
  Undo2,
} from "lucide-react";
import {
  useLabels,
  Badge,
  Button,
  Card,
  EmptyState,
  List,
  ListRow,
  Progress,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
  Skeleton,
} from "../../src";

function getExamples(en: boolean) {
  const steps = [
    {
      id: "todo",
      label: en ? "To do" : "Teendő",
      icon: CircleDashed,
      tone: "default",
      detail: en ? "Due today at 16:00" : "Ma 16:00-ig",
      action: en ? "Start" : "Elkezdem",
    },
    {
      id: "draft",
      label: en ? "Draft" : "Piszkozat",
      icon: PencilLine,
      tone: "info",
      detail: en ? "Saved at 14:32" : "Mentve 14:32-kor",
      action: en ? "Continue" : "Folytatom",
    },
    {
      id: "submitted",
      label: en ? "Submitted" : "Beadva",
      icon: Send,
      tone: "info",
      detail: en ? "Today at 14:40" : "Ma 14:40-kor",
      action: en ? "View submission" : "Megnézem a beadást",
    },
    {
      id: "revision",
      label: en ? "Needs revision" : "Javítandó",
      icon: Undo2,
      tone: "warning",
      detail: en ? "Due today at 16:00" : "Ma 16:00-ig",
      action: en ? "Revise" : "Javítom",
    },
    {
      id: "done",
      label: en ? "Done" : "Kész",
      icon: CheckCircle2,
      tone: "success",
      detail: en ? "Accepted at 15:20" : "Elfogadva 15:20-kor",
      action: en ? "View feedback" : "Visszajelzés megnyitása",
    },
  ] as const;

  const examples = [
    ...steps,
    { id: "loading", label: en ? "Loading" : "Betöltés" },
    { id: "empty", label: en ? "Empty list" : "Üres lista" },
    { id: "error", label: en ? "Error" : "Hiba" },
    { id: "long", label: en ? "Long title" : "Hosszú cím" },
  ];
  const answer = en
    ? "My plane flew an average of 4 metres."
    : "A repülőm átlagosan 4 méterre repült.";
  const measurements = en
    ? "The first throw went 3 metres, the second 5 metres and the third 4 metres."
    : "Az első dobás 3 méter, a második 5 méter, a harmadik 4 méter volt.";

  return { steps, examples, answer, measurements };
}

// A folded sheet on squared paper. The caption contains all the information.
function PaperPlane() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--info)_1px,transparent_1px),linear-gradient(to_bottom,var(--info)_1px,transparent_1px)] bg-size-[18px_18px] opacity-10" />
      <div className="absolute top-9 -left-6 h-10 w-[70%] -rotate-6 rounded-[50%] border-b-2 border-dashed border-info/70" />
      <div className="absolute top-12 left-[34%] size-7 -rotate-12 rounded-full border-2 border-dashed border-info/70" />
      <div className="absolute top-3 right-[8%] h-20 w-[34%] -rotate-6">
        <div className="absolute inset-0 bg-info [clip-path:polygon(0_32%,100%_0,23%_55%)]" />
        <div className="absolute inset-0 bg-foreground [clip-path:polygon(23%_55%,100%_0,29%_89%)]" />
        <div className="absolute inset-0 bg-info/60 [clip-path:polygon(29%_89%,34%_60%,100%_0)]" />
        <div className="absolute inset-0 bg-info [clip-path:polygon(34%_60%,100%_0,70%_100%)]" />
        <div className="absolute inset-0 bg-background/55 [clip-path:polygon(34%_60%,100%_0,51%_64%)]" />
      </div>
    </div>
  );
}

function Today({ example, retry }: { example: string; retry: () => void }) {
  const en = useLabels().language === "en";
  const { steps, answer, measurements } = getExamples(en);
  const step = steps.find((item) => item.id === example) ?? steps[0];
  const done = step.id === "done";
  const count = done ? 2 : 1;
  const title =
    example === "long"
      ? en
        ? "How does the shape of your paper plane’s wings affect the average distance across three throws?"
        : "Hogyan befolyásolja a papírrepülőd szárnyának formája a három dobás átlagos távolságát?"
      : en
        ? "How far does your paper plane fly?"
        : "Milyen messzire száll a papírrepülőd?";
  const feedback =
    step.id === "revision"
      ? en
        ? "Include all three distances so I can follow your calculation."
        : "Írd le mindhárom dobás eredményét is, hogy lássam, hogyan számoltál."
      : done
        ? en
          ? "Now I can see how you got 4 metres from your measurements. Well done!"
          : "Most már a méréseidből is látom, hogyan kaptad a 4 métert. Szép munka!"
        : null;

  if (example === "loading")
    return (
      <div role="status" className="grid gap-4">
        <span className="sr-only">{en ? "Loading tasks" : "A teendők betöltése"}</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-72" />
        <Skeleton className="h-20" />
      </div>
    );
  if (example === "empty")
    return (
      <EmptyState
        message={en ? "You have finished all your tasks for today." : "Mára nincs több teendőd."}
      />
    );
  if (example === "error")
    return (
      <EmptyState
        message={en ? "Unable to load your tasks." : "Nem sikerült betölteni a teendőket."}
        action={<Button onClick={retry}>{en ? "Try again" : "Újrapróbálom"}</Button>}
      />
    );

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Progress
          max={3}
          value={count}
          aria-label={en ? "Completed assignments" : "Kész feladatok"}
          className="min-w-16 flex-1"
        />
        <span className="text-sm font-semibold">
          {en ? `${count} of 3 complete` : `3 feladatból ${count} kész`}
        </span>
      </div>
      <Card className="gap-0 overflow-hidden p-0 shadow-card sm:p-0">
        <div className="relative flex h-24 items-start bg-info-muted p-3">
          <PaperPlane />
          <Badge variant={step.tone} className="relative h-7 rounded-full bg-background text-sm">
            <step.icon className="size-4" aria-hidden />
            {step.label}
          </Badge>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-sm font-semibold text-muted-foreground">
            {en ? "Science" : "Természetismeret"}
          </p>
          <h2 className="text-2xl leading-7 font-extrabold tracking-tight text-balance">{title}</h2>
          <div className="flex items-center gap-2">
            <Clock3 className="size-4" aria-hidden />
            {step.detail}
          </div>
          {feedback && (
            <div className={`rounded-lg p-3 ${done ? "bg-success-muted" : "bg-warning-muted"}`}>
              <p className="mb-1 flex items-center gap-2 text-sm font-bold">
                <MessageCircle className="size-4" aria-hidden />
                {en ? "Feedback from Dori" : "Dóri visszajelzése"}
              </p>
              <p>{feedback}</p>
            </div>
          )}
          {step.id === "submitted" && (
            <p>
              {en ? "Waiting for your teacher’s feedback." : "A tanárod visszajelzésére vársz."}
            </p>
          )}
          <Sheet>
            <SheetTrigger asChild>
              <Button className="mt-1 h-auto min-h-12 w-full whitespace-normal px-3 py-2 tracking-normal">
                {step.action} <ArrowRight aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent className="[overflow-wrap:anywhere]">
              <SheetHeader>
                <SheetTitle>{title}</SheetTitle>
                <SheetDescription>
                  {en ? "Science ·" : "Természetismeret ·"} {step.label}
                </SheetDescription>
              </SheetHeader>
              <SheetBody className="space-y-3">
                <p>
                  {en
                    ? "Fold a paper plane. Throw it three times from the same spot. Measure each distance and calculate the average."
                    : "Hajts egy papírrepülőt! Dobd el háromszor ugyanarról a helyről. Mérd meg a távolságokat, és számold ki az átlagukat."}
                </p>
                {step.id !== "todo" && (
                  <div className="rounded-lg bg-muted p-3">
                    <h3 className="font-bold">
                      {step.id === "draft"
                        ? en
                          ? "Your draft"
                          : "Piszkozatod"
                        : en
                          ? "Your submission"
                          : "A beadásod"}
                    </h3>
                    <p>
                      {done && measurements} {answer}
                    </p>
                  </div>
                )}
                {feedback && <p>{feedback}</p>}
              </SheetBody>
            </SheetContent>
          </Sheet>
        </div>
      </Card>
      <h2 className="mt-6 mb-1 text-lg font-bold">
        {en ? "More assignments" : "További feladatok"}
      </h2>
      <List>
        <ListRow
          title={en ? "Reading journal" : "Olvasónapló"}
          meta={en ? "Hungarian · due today at 18:00" : "Magyar · ma 18:00-ig"}
          aside={
            <BookOpen
              aria-hidden
              className="size-10 rounded-lg bg-warning-muted p-2 text-warning"
            />
          }
          className="flex-row-reverse justify-end py-3"
        />
        <ListRow
          title={en ? "Plane shapes" : "Síkidomok"}
          meta={en ? "Mathematics · done" : "Matematika · kész"}
          aside={
            <Shapes
              aria-hidden
              className="size-10 rounded-lg bg-success-muted p-2 text-foreground"
            />
          }
          className="flex-row-reverse justify-end py-3"
        />
      </List>
    </>
  );
}

export default function TodayExample({ state = "todo" }: { state?: string }) {
  const en = useLabels().language === "en";
  const { examples } = getExamples(en);
  const [index, setIndex] = useState(() => examples.findIndex(({ id }) => id === state));
  return (
    <div data-density="comfortable" className="mx-auto max-w-[360px]">
      <header
        aria-label={en ? "Example state" : "Példa állapota"}
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b p-3"
      >
        <Button
          variant="outline"
          size="icon"
          aria-label={en ? "Previous state" : "Előző állapot"}
          disabled={index === 0}
          onClick={() => setIndex(index - 1)}
        >
          <ChevronLeft />
        </Button>
        <Select
          aria-label={en ? "State" : "Állapot"}
          value={examples[index].label}
          onChange={(event) =>
            setIndex(examples.findIndex(({ label }) => label === event.target.value))
          }
        >
          {examples.map(({ id, label }) => (
            <option key={id}>{label}</option>
          ))}
        </Select>
        <Button
          variant="outline"
          size="icon"
          aria-label={en ? "Next state" : "Következő állapot"}
          disabled={index === examples.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          <ChevronRight />
        </Button>
      </header>
      <main className="p-4 leading-6 [overflow-wrap:anywhere]">
        <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          {en ? "Wednesday, 7 October" : "Október 7., szerda"}
        </p>
        <h1 className="mt-1 mb-3 text-3xl font-extrabold tracking-tight">
          {en ? "Today’s tasks" : "Mai teendők"}
        </h1>
        <div aria-live="polite" aria-atomic="true">
          <Today example={examples[index].id} retry={() => setIndex(0)} />
        </div>
      </main>
    </div>
  );
}
