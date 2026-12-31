import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, MessageCircle, Users } from "lucide-react";
import {
  useLabels,
  useMediaQuery,
  Alert,
  AlertTitle,
  AppFrame,
  Button,
  Card,
  EmptyState,
  Field,
  List,
  ListRow,
  NavigationItem,
  PageHeader,
  PrimaryNavigation,
  Progress,
  StatusBadge,
  Textarea,
} from "../../src";

type Work = { id: number; student: string; task: string; text: string; sent: string; result?: "accepted" | "revision" };

export default function MentorExample() {
  const en = useLabels().language === "en";
  const wide = useMediaQuery("(min-width: 1024px)");
  const [works, setWorks] = useState<Work[]>(
    en
      ? [
          { id: 1, student: "Demo Lilla", task: "Paper plane", text: "My plane flew an average of 4 metres.", sent: "today, 14:40" },
          { id: 2, student: "Demo Marci", task: "Paper plane", text: "I threw it three times: 3, 6 and 6 metres. The average is 5 metres.", sent: "today, 13:15" },
          { id: 3, student: "Demo Nora", task: "Reading journal", text: "The main character changes when she has to choose between her friends.", sent: "yesterday" },
        ]
      : [
          { id: 1, student: "Test Lilla", task: "Papírrepülő", text: "A repülőm átlagosan 4 méterre repült.", sent: "ma, 14:40" },
          { id: 2, student: "Test Marci", task: "Papírrepülő", text: "Háromszor dobtam el: 3, 6 és 6 méter. Az átlag 5 méter.", sent: "ma, 13:15" },
          { id: 3, student: "Test Nóra", task: "Olvasónapló", text: "A főszereplő megváltozik, amikor választania kell a barátai között.", sent: "tegnap" },
        ],
  );
  const [openId, setOpenId] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [error, setError] = useState(false);
  const waiting = works.filter(({ result }) => !result);
  const done = works.length - waiting.length;
  // With room for both, the first one is open right away.
  const current = works.find(({ id }) => id === openId) ?? (wide ? waiting[0] : undefined);

  // On a phone the opened work is a page of its own.
  const Title = wide ? "h2" : "h1";
  const title = useRef<HTMLHeadingElement>(null);
  const note = useRef<HTMLTextAreaElement>(null);
  const rows = useRef<Record<number, HTMLButtonElement | null>>({});
  const left = useRef<number | undefined>(undefined);
  const [moved, setMoved] = useState(0);
  // The focus follows the opened work, and returns to its row on the way back.
  useEffect(() => {
    if (moved) (title.current ?? rows.current[left.current ?? 0])?.focus();
  }, [moved]);
  const open = (id: number | null) => {
    left.current = current?.id;
    setOpenId(id);
    setError(false);
    setMoved(moved + 1);
  };
  const answer = (result: Work["result"]) => {
    if (!current) return;
    // Sending something back without a reason would not help the student.
    if (result === "revision" && !notes[current.id]?.trim()) {
      setError(true);
      note.current?.focus();
      return;
    }
    setWorks(works.map((work) => (work.id === current.id ? { ...work, result } : work)));
    open(waiting.find(({ id }) => id !== current.id)?.id ?? null);
  };

  const menu = [
    { label: en ? "Feedback" : "Visszajelzés", icon: MessageCircle, active: true },
    { label: en ? "My group" : "Csoportom", icon: Users },
    { label: en ? "Modules" : "Modulok", icon: BookOpen },
  ];
  const list = (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-2">
        <span className="text-sm">{en ? `${done} of ${works.length} answered` : `${works.length} munkából ${done} kész`}</span>
        <Progress value={done} max={works.length} aria-label={en ? "Answered works" : "Megválaszolt munkák"} />
      </div>
      <List aria-label={en ? "Submitted works" : "Beadott munkák"}>
        {works.map((work) => (
          <ListRow
            key={work.id}
            asChild
            title={work.student}
            meta={`${work.task} · ${work.sent}`}
            aside={
              work.result === "accepted" ? (
                <StatusBadge tone="success">{en ? "Accepted" : "Elfogadva"}</StatusBadge>
              ) : work.result ? (
                <StatusBadge tone="warning">{en ? "To revise" : "Javítandó"}</StatusBadge>
              ) : undefined
            }
            chevron={!work.result}
            className={work.id === current?.id ? "rounded-control bg-muted px-3" : "px-3"}
          >
            <button
              ref={(element) => {
                rows.current[work.id] = element;
              }}
              type="button"
              className="w-full text-left"
              aria-current={work.id === current?.id || undefined}
              onClick={() => open(work.id)}
            />
          </ListRow>
        ))}
      </List>
    </section>
  );
  const detail = current && (
    <section className="flex min-w-0 flex-col gap-5">
      {!wide && (
        <Button variant="ghost" size="xs" className="-ml-3 self-start" onClick={() => open(null)}>
          <ArrowLeft aria-hidden /> {en ? "All works" : "Minden munka"}
        </Button>
      )}
      <Title ref={title} tabIndex={-1} className="text-xl font-semibold outline-none">
        {current.student}: {current.task}
      </Title>
      <Card>{current.text}</Card>
      {current.result ? (
        <Alert variant="success">
          <AlertTitle>{en ? "Your feedback has been sent" : "A visszajelzésed elment"}</AlertTitle>
        </Alert>
      ) : (
        <>
          <Field
            label={en ? "Feedback" : "Visszajelzés"}
            help={en ? `${current.student} will read this.` : `${current.student} ezt olvassa majd.`}
            error={error && (en ? "Write what to change, so it can be revised." : "Írd le, min változtasson, hogy javítani tudja.")}
          >
            <Textarea
              ref={note}
              rows={4}
              value={notes[current.id] ?? ""}
              onChange={(event) => {
                setNotes({ ...notes, [current.id]: event.target.value });
                setError(false);
              }}
            />
          </Field>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => answer("accepted")}>{en ? "Accept" : "Elfogadom"}</Button>
            <Button variant="outline" onClick={() => answer("revision")}>
              {en ? "Ask for a revision" : "Javítást kérek"}
            </Button>
          </div>
        </>
      )}
    </section>
  );
  const finished = (
    <EmptyState
      message={
        <span ref={title} tabIndex={-1} className="outline-none">
          {en ? "You have answered everyone for today." : "Mára mindenkinek válaszoltál."}
        </span>
      }
    />
  );
  return (
    <AppFrame
      density="compact"
      primaryNavigation={
        <PrimaryNavigation as="nav" aria-label={en ? "Main menu" : "Főmenü"} className="gap-1">
          {menu.map(({ label, icon: Icon, active }) => (
            <NavigationItem key={label} asChild active={active}>
              <a href="#/mentor">
                <Icon aria-hidden className="size-4" /> {label}
              </a>
            </NavigationItem>
          ))}
        </PrimaryNavigation>
      }
      mobileHeader={
        <header className="flex min-h-14 items-center border-b px-4 font-semibold md:hidden">
          {en ? "Example School" : "Test iskola"}
        </header>
      }
    >
      <main className="flex flex-col gap-6">
        {(wide || !current) && <PageHeader title={en ? "Waiting for feedback" : "Visszajelzésre vár"} />}
        {wide ? (
          <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-10">
            {list}
            {detail ?? finished}
          </div>
        ) : (
          (detail ?? (
            <>
              {list}
              {!waiting.length && finished}
            </>
          ))
        )}
      </main>
    </AppFrame>
  );
}
