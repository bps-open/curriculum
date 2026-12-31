import { Unstyled } from "@storybook/addon-docs/blocks";
import { ScreenFrame, type Screen } from "./preview-frame";
import { Heading, PageLink } from "./text";

const contexts: { title: string; text: string; page: string; story: string; screen: Screen; height: number }[] = [
  {
    title: "Tanulás",
    text: "Telefonra, levegősen. A diák egy pillantásból látja, mi a következő lépése.",
    page: "today",
    story: "tanulás-mai-teendők--example",
    screen: "phone",
    height: 760,
  },
  {
    title: "Ügyintézés",
    text: "Sűrűn, sok adattal. A munkatárs gyorsan keres, összevet és dönt.",
    page: "admin-list",
    story: "admin-list--example",
    screen: "desktop",
    height: 660,
  },
  {
    title: "Szerkesztés",
    text: "Hosszú munkához. Mindig látszik, el van-e mentve, és mit látnak az olvasók.",
    page: "editor-workspace",
    story: "editor-workspace--example",
    screen: "desktop",
    height: 660,
  },
];

const tasks: { task: string; pages: [id: string, title: string][] }[] = [
  { task: "Űrlapot készítek", pages: [["forms", "Űrlapok és validáció"], ["choose-inputs", "Melyik mező kell?"]] },
  { task: "Listát szűrök", pages: [["search-and-filter", "Szűrhető lista"], ["admin-list", "Adminisztrációs lista"]] },
  { task: "Tartalmat teszek közzé", pages: [["draft-and-publish", "Piszkozat és közzététel"], ["editor-workspace", "Szerkesztői munkaterület"]] },
  { task: "Telefonos teendőlistát tervezek", pages: [["today", "Mai teendők"], ["mobile-data", "Mobilos adatmegjelenítés"]] },
  { task: "Valamit törölni kell", pages: [["confirm-delete", "Törlés és megerősítés"], ["choose-overlays", "Melyik ablak kell?"]] },
  { task: "Várni kell, vagy hiba történt", pages: [["loading-states", "Betöltés, üres és hibás állapotok"], ["choose-feedback", "Melyik visszajelzés kell?"]] },
];

const Context = ({ title, text, page, story, screen, height }: (typeof contexts)[number]) => (
  <li className="group relative flex min-w-0 flex-col gap-1 rounded-lg focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-4">
    <div inert className="mb-2 overflow-hidden rounded-lg border group-hover:border-foreground/40">
      <ScreenFrame story={story} screen={screen} title={title} height={height} />
    </div>
    <h2 className="text-lg font-semibold">
      <PageLink to={page} className="outline-none group-hover:underline after:absolute after:inset-0">
        {title}
      </PageLink>
    </h2>
    <p className="max-w-[60ch] text-muted-foreground">{text}</p>
  </li>
);

export function Home() {
  const [learning, ...work] = contexts;
  return (
    <Unstyled>
      <article className="flex flex-col gap-12 text-foreground [overflow-wrap:anywhere]" lang="hu">
        <header className="flex flex-col gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">BPS UI</h1>
          <p className="max-w-[65ch]">
            A Budapest School közös felülete: tervezési alapok, komponensek és kipróbálható minták. A MyBPS Next és a
            kurikulumszerkesztő is ebből épül. Minden képernyő ugyanazokból a{" "}
            <PageLink to="principles">tervezési alapelvekből</PageLink> következik.
          </p>
        </header>
        <ul className="grid grid-cols-1 gap-x-8 gap-y-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <Context {...learning} />
          <li className="min-w-0">
            <ul className="flex flex-col gap-10">
              {work.map((item) => (
                <Context key={item.page} {...item} />
              ))}
            </ul>
          </li>
        </ul>
        <section className="flex flex-col gap-3">
          <Heading>Miből indulsz?</Heading>
          <ul className="divide-y border-y">
            {tasks.map(({ task, pages }) => (
              <li key={task} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <span className="font-semibold">{task}</span>
                <span className="flex flex-wrap gap-x-6 gap-y-1">
                  {pages.map(([id, title]) => (
                    <PageLink key={id} to={id}>
                      {title}
                    </PageLink>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <div className="grid gap-10 md:grid-cols-3">
          <section className="flex flex-col items-start gap-2">
            <Heading>Komponensek</Heading>
            <p>Minden komponens élő képpel, csoportonként, kereshetően.</p>
            <PageLink to="gallery">Komponensgaléria</PageLink>
          </section>
          <section className="flex flex-col items-start gap-2">
            <Heading>Fejlesztőknek</Heading>
            <p>Függőség, stíluslap és az első komponens.</p>
            <PageLink to="install">Telepítés</PageLink>
          </section>
          <section className="flex flex-col items-start gap-2">
            <Heading>AI-ügynököknek</Heading>
            <p>Bemásolható utasítás és géppel olvasható leírások.</p>
            <PageLink to="agents">Útmutató ügynököknek</PageLink>
          </section>
        </div>
      </article>
    </Unstyled>
  );
}
