/// <reference types="vite/client" />
import { useEffect, useState, type ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { Button, DESK_QUERY, useMediaQuery, DensityContext, LabelsProvider, type UILanguage, Input, NavigationItem, Select, Switch } from "../src";
import {
  agentPrompt,
  catalog,
  componentMarkdown,
  consumerCode,
  entries,
  SOURCE_URL,
  sourcesOf,
  usage,
  type CatalogEntry,
} from "./catalog";
import "./gallery.css";

const examples = import.meta.glob<ComponentType>("./components/*.tsx", {
  eager: true,
  import: "default",
});
const exampleCode = import.meta.glob<string>("./components/*.tsx", {
  eager: true,
  query: "?raw",
  import: "default",
});
const sourceCode = import.meta.glob<string>(["../src/*.tsx", "!../src/*.test.tsx"], {
  query: "?raw",
  import: "default",
});
const loadSources = (entry: CatalogEntry) =>
  Promise.all(
    sourcesOf(entry).map(async (name) => ({
      name,
      code: await sourceCode[`../src/${name}.tsx`](),
    })),
  );

const pageFromHash = () => location.hash.replace(/^#\/?/, "");

function CopyButton({ label, text }: { label: string; text: () => string | Promise<string> }) {
  const [state, setState] = useState(label);
  return (
    <Button
      type="button"
      variant="outline"
      size="xs"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(await text());
          setState("Kimásolva");
        } catch {
          setState("Nem sikerült másolni");
        }
        window.setTimeout(() => setState(label), 2000);
      }}
    >
      <span aria-live="polite">{state}</span>
    </Button>
  );
}

function Code({ children, wrap = false }: { children: string; wrap?: boolean }) {
  return (
    <pre
      tabIndex={0}
      className={`max-h-[70vh] overflow-auto rounded-lg bg-bps-gray-900 p-4 font-mono text-xs leading-5 text-bps-white focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-none ${wrap ? "break-words whitespace-pre-wrap" : ""}`}
    >
      <code>{children}</code>
    </pre>
  );
}

function Description({ children }: { children: string }) {
  return children
    .split("`")
    .map((part, i) =>
      i % 2 ? <code key={i} className="rounded-sm bg-muted px-1 text-[0.9em]">{part}</code> : part,
    );
}

function Example({ id, admin, language }: { id: string; admin: boolean; language: UILanguage }) {
  const Component = examples[`./components/${id}.tsx`];
  const density = admin ? "admin" : undefined;
  return (
    <DensityContext.Provider value={density}>
      <div data-density={density} lang={language}>
        <LabelsProvider language={language}>
          <Component key={language} />
        </LabelsProvider>
      </div>
    </DensityContext.Provider>
  );
}

function ComponentPage({ entry, english, setEnglish }: { entry: CatalogEntry; english: boolean; setEnglish: (value: boolean) => void }) {
  const [adminRequested, setAdmin] = useState(false);
  const desktop = useMediaQuery(DESK_QUERY);
  const admin = desktop && adminRequested;
  const [sources, setSources] = useState<{ name: string; code: string }[]>([]);
  const code = exampleCode[`./components/${entry.id}.tsx`];
  useEffect(() => {
    let current = true;
    void loadSources(entry).then((loaded) => current && setSources(loaded));
    return () => {
      current = false;
    };
  }, [entry]);
  return (
    <article className="flex min-w-0 flex-col gap-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold">{entry.title}</h1>
        <p className="max-w-2xl"><Description>{entry.description}</Description></p>
        <div className="flex flex-wrap gap-2">
          <CopyButton
            label="Másolás ügynöknek"
            text={async () => componentMarkdown(entry, code, await loadSources(entry))}
          />
          <Button variant="ghost" size="xs" asChild>
            <a href={`./components/${entry.id}.md`}>Markdown</a>
          </Button>
        </div>
      </header>
      <section className="flex flex-col gap-3" aria-labelledby="example-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="example-title" className="text-lg font-semibold">Példa</h2>
          <Switch label="Angol példa" checked={english} onCheckedChange={setEnglish} />
          {entry.adminPreview && desktop && (
            <Switch label="Admin sűrűség" checked={admin} onCheckedChange={setAdmin} />
          )}
        </div>
        {entry.framed ? (
          <iframe
            title={`${entry.title} példa`}
            src={`./index.html?example=${entry.id}&lang=${english ? "en" : "hu"}${admin ? "&density=admin" : ""}`}
            className="h-[640px] w-full rounded-lg border"
          />
        ) : (
          <div data-testid="example" className="min-w-0 rounded-lg border p-5 sm:p-8">
            <Example id={entry.id} admin={admin} language={english ? "en" : "hu"} />
          </div>
        )}
      </section>
      <section className="flex flex-col gap-3" aria-labelledby="code-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="code-title" className="text-lg font-semibold">Kód</h2>
          <CopyButton label="Kód másolása" text={() => consumerCode(code)} />
        </div>
        <Code>{consumerCode(code)}</Code>
      </section>
      {sources.length > 0 && (
        <section className="flex flex-col gap-3" aria-labelledby="source-title">
          <h2 id="source-title" className="text-lg font-semibold">Propok és forrás</h2>
          {sources.map(({ name, code }) => (
            <details key={name}>
              <summary className="cursor-pointer py-2 font-mono text-sm">src/{name}.tsx</summary>
              <Code>{code.trim()}</Code>
            </details>
          ))}
        </section>
      )}
    </article>
  );
}

function Home() {
  return (
    <article className="flex min-w-0 flex-col gap-10">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-extrabold">
          BPS UI<span className="text-primary" aria-hidden>.</span>
        </h1>
        <p className="max-w-2xl">
          A Budapest School közös React-komponensei. A MyBPS Next és a kurikulumszerkesztő is ezekből
          épül. Itt kipróbálhatod őket, és kimásolhatod a kódjukat.
        </p>
      </header>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Használat</h2>
        <p className="max-w-2xl">
          React 19 és Tailwind CSS 4 kell hozzá, az ikonok a lucide-react csomagból jönnek. A könyvtár
          nincs fent az npm-en: a BPS repójában helyi függőség, a{" "}
          <a className="text-link underline" href={SOURCE_URL}>forrása nyilvános</a>.
        </p>
        <Code>{usage}</Code>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Ügynököknek</h2>
        <p className="max-w-2xl">
          Add oda ezt a kódoló ügynöködnek. Az{" "}
          <a className="text-link underline" href="./llms.txt">llms.txt</a> minden komponenshez egy
          Markdown-fájlra mutat, példával és a propokkal.
        </p>
        <Code wrap>{agentPrompt}</Code>
        <div><CopyButton label="Szöveg másolása" text={() => agentPrompt} /></div>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">Teljes oldalminták</h2>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><a href="./gallery.html?layout=workspace">Szerkesztői munkaterület</a></Button>
          <Button variant="outline" asChild><a href="./gallery.html?layout=admin">Admin lista és részlet</a></Button>
          <Button variant="outline" asChild><a href="./gallery.html?layout=form">Admin űrlapoldal</a></Button>
        </div>
      </section>
      {catalog.map(({ group, entries }) => (
        <section key={group} className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{group}</h2>
          <ul className="grid gap-x-8 sm:grid-cols-2">
            {entries.map((entry) => (
              <li key={entry.id} className="border-t py-3">
                <a className="font-semibold hover:underline" href={`#/${entry.id}`}>{entry.title}</a>
                <p className="text-sm text-muted-foreground"><Description>{entry.description}</Description></p>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}

function Site() {
  const [english, setEnglish] = useState(params.get("lang") === "en");
  function changeLanguage(enabled: boolean) {
    const url = new URL(location.href);
    if (enabled) url.searchParams.set("lang", "en");
    else url.searchParams.delete("lang");
    history.replaceState(null, "", url);
    setEnglish(enabled);
  }
  const [page, setPage] = useState(pageFromHash);
  const [query, setQuery] = useState("");
  const entry = entries.find(({ id }) => id === page);
  useEffect(() => {
    const update = () => {
      setPage(pageFromHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    document.title = entry ? `${entry.title} · BPS UI` : "BPS UI";
  }, [entry]);
  const needle = query.trim().toLowerCase();
  const found = catalog
    .map(({ group, entries }) => ({
      group,
      entries: entries.filter((e) => `${e.title} ${e.description}`.toLowerCase().includes(needle)),
    }))
    .filter(({ entries }) => entries.length > 0);
  return (
    <div className="lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <nav
        aria-label="Komponensek"
        className="hidden h-dvh flex-col gap-4 overflow-y-auto border-r p-4 lg:sticky lg:top-0 lg:flex"
      >
        <a href="#/" className="px-3 pt-2 text-lg font-extrabold">
          BPS UI<span className="text-primary" aria-hidden>.</span>
        </a>
        <Input
          type="search"
          aria-label="Komponens keresése"
          placeholder="Komponens keresése"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="shrink-0"
        />
        {found.map(({ group, entries }) => (
          <section key={group}>
            <h2 className="px-3 py-1 text-xs font-semibold text-muted-foreground">{group}</h2>
            {entries.map(({ id, title }) => (
              <NavigationItem key={id} asChild active={id === page} className="min-h-9">
                <a href={`#/${id}`} aria-current={id === page ? "page" : undefined}>{title}</a>
              </NavigationItem>
            ))}
          </section>
        ))}
        {found.length === 0 && <p className="px-3 text-sm">Nincs ilyen komponens.</p>}
      </nav>
      <nav aria-label="Komponensek" className="border-b p-4 lg:hidden">
        <Select
          aria-label="Komponens választása"
          value={entry?.id ?? ""}
          onChange={(event) => {
            location.hash = `/${event.target.value}`;
          }}
        >
          <option value="">BPS UI – áttekintés</option>
          {catalog.map(({ group, entries }) => (
            <optgroup key={group} label={group}>
              {entries.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
            </optgroup>
          ))}
        </Select>
      </nav>
      <main className="mx-auto w-full max-w-5xl min-w-0 px-4 py-8 sm:px-10 sm:py-12">
        {entry ? <ComponentPage key={entry.id} entry={entry} english={english} setEnglish={changeLanguage} /> : <Home />}
      </main>
    </div>
  );
}

const params = new URLSearchParams(location.search);
const framed = entries.find(({ id }) => id === params.get("example"));
const language = params.get("lang") === "en" ? "en" : "hu";
if (framed) document.documentElement.lang = language;
createRoot(document.getElementById("root")!).render(
  framed ? <Example id={framed.id} language={language} admin={params.get("density") === "admin"} /> : <Site />,
);
