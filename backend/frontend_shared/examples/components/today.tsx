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

const steps = [
  {
    label: "Teendő",
    icon: CircleDashed,
    tone: "default",
    detail: "Ma 16:00-ig",
    action: "Elkezdem",
  },
  {
    label: "Piszkozat",
    icon: PencilLine,
    tone: "info",
    detail: "Mentve 14:32-kor",
    action: "Folytatom",
  },
  {
    label: "Beadva",
    icon: Send,
    tone: "info",
    detail: "Ma 14:40-kor",
    action: "Megnézem a beadást",
  },
  { label: "Javítandó", icon: Undo2, tone: "warning", detail: "Ma 16:00-ig", action: "Javítom" },
  {
    label: "Kész",
    icon: CheckCircle2,
    tone: "success",
    detail: "Elfogadva 15:20-kor",
    action: "Visszajelzés megnyitása",
  },
] as const;

const examples = [
  ...steps.map((step) => step.label),
  "Betöltés",
  "Üres lista",
  "Hiba",
  "Hosszú cím",
];
const answer = "A repülőm átlagosan 4 méterre repült.";
const measurements = "Az első dobás 3 méter, a második 5 méter, a harmadik 4 méter volt.";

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
  const step = steps.find((item) => item.label === example) ?? steps[0];
  const done = step.label === "Kész";
  const count = done ? 2 : 1;
  const title =
    example === "Hosszú cím"
      ? "Hogyan befolyásolja a papírrepülőd szárnyának formája a három dobás átlagos távolságát?"
      : "Milyen messzire száll a papírrepülőd?";
  const feedback =
    step.label === "Javítandó"
      ? "Írd le mindhárom dobás eredményét is, hogy lássam, hogyan számoltál."
      : done
        ? "Most már a méréseidből is látom, hogyan kaptad a 4 métert. Szép munka!"
        : null;

  if (example === "Betöltés")
    return (
      <div role="status" className="grid gap-4">
        <span className="sr-only">A teendők betöltése</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-72" />
        <Skeleton className="h-20" />
      </div>
    );
  if (example === "Üres lista") return <EmptyState message="Mára nincs több teendőd." />;
  if (example === "Hiba")
    return (
      <EmptyState
        message="Nem sikerült betölteni a teendőket."
        action={<Button onClick={retry}>Újrapróbálom</Button>}
      />
    );

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-4">
        <Progress
          max={3}
          value={count}
          aria-label="Kész feladatok"
          className="min-w-16 flex-1 [&>div]:bg-success"
        />
        <span className="text-sm font-semibold">3 feladatból {count} kész</span>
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
          <p className="text-sm font-semibold text-muted-foreground">Természetismeret</p>
          <h2 className="text-2xl leading-7 font-extrabold tracking-tight text-balance">{title}</h2>
          <div className="flex items-center gap-2">
            <Clock3 className="size-4" aria-hidden />
            {step.detail}
          </div>
          {feedback && (
            <div className={`rounded-lg p-3 ${done ? "bg-success-muted" : "bg-warning-muted"}`}>
              <p className="mb-1 flex items-center gap-2 text-sm font-bold">
                <MessageCircle className="size-4" aria-hidden />
                Dóri visszajelzése
              </p>
              <p>{feedback}</p>
            </div>
          )}
          {step.label === "Beadva" && <p>A tanárod visszajelzésére vársz.</p>}
          <Sheet>
            <SheetTrigger asChild>
              <Button className="mt-1 h-auto min-h-12 w-full whitespace-normal px-3 py-2 tracking-normal">
                {step.action} <ArrowRight aria-hidden />
              </Button>
            </SheetTrigger>
            <SheetContent className="[overflow-wrap:anywhere]">
              <SheetHeader>
                <SheetTitle>{title}</SheetTitle>
                <SheetDescription>Természetismeret · {step.label}</SheetDescription>
              </SheetHeader>
              <SheetBody className="space-y-3">
                <p>
                  Hajts egy papírrepülőt! Dobd el háromszor ugyanarról a helyről. Mérd meg a
                  távolságokat, és számold ki az átlagukat.
                </p>
                {step.label !== "Teendő" && (
                  <div className="rounded-lg bg-muted p-3">
                    <h3 className="font-bold">
                      {step.label === "Piszkozat" ? "Piszkozatod" : "A beadásod"}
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
      <h2 className="mt-6 mb-1 text-lg font-bold">További feladatok</h2>
      <List>
        <ListRow
          title="Olvasónapló"
          meta="Magyar · ma 18:00-ig"
          aside={
            <BookOpen
              aria-hidden
              className="size-10 rounded-lg bg-warning-muted p-2 text-warning"
            />
          }
          className="flex-row-reverse justify-end py-3"
        />
        <ListRow
          title="Síkidomok"
          meta="Matematika · kész"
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

export default function TodayExample() {
  const [example, setExample] = useState(examples[0]);
  const index = examples.indexOf(example);
  return (
    <div data-density="comfortable" className="mx-auto max-w-[360px]">
      <header
        aria-label="Példa állapota"
        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 border-b p-3"
      >
        <Button
          variant="outline"
          size="icon"
          aria-label="Előző állapot"
          disabled={index === 0}
          onClick={() => setExample(examples[index - 1])}
        >
          <ChevronLeft />
        </Button>
        <Select
          aria-label="Állapot"
          value={example}
          onChange={(event) => setExample(event.target.value)}
        >
          {examples.map((label) => (
            <option key={label}>{label}</option>
          ))}
        </Select>
        <Button
          variant="outline"
          size="icon"
          aria-label="Következő állapot"
          disabled={index === examples.length - 1}
          onClick={() => setExample(examples[index + 1])}
        >
          <ChevronRight />
        </Button>
      </header>
      <main className="p-4 leading-6 [overflow-wrap:anywhere]">
        <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <CalendarDays className="size-4" aria-hidden />
          Október 7., szerda
        </p>
        <h1 className="mt-1 mb-3 text-3xl font-extrabold tracking-tight">Mai teendők</h1>
        <div aria-live="polite" aria-atomic="true">
          <Today example={example} retry={() => setExample(examples[0])} />
        </div>
      </main>
    </div>
  );
}
