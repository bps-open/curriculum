import { Suspense, lazy, useEffect, useRef, useState, type ComponentType } from "react";
import { Unstyled } from "@storybook/addon-docs/blocks";
import { addressOf, catalog, kindOf, storyTitle, type CatalogEntry } from "../../examples/catalog";
import {
  Button,
  DensityContext,
  EmptyState,
  LabelsProvider,
  SearchInput,
  Skeleton,
} from "../../src";
import { useToolbar } from "./globals";
import { ScreenFrame } from "./preview-frame";
import { PageLink } from "./text";

const examples = import.meta.glob<{ default: ComponentType }>("../../examples/components/*.tsx");
const live = Object.fromEntries(
  Object.entries(examples).map(([path, load]) => [path.match(/([\w-]+)\.tsx$/)![1], lazy(load)]),
);

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** The first sentence is enough to choose. */
const short = (text: string) => (text.match(/^.*?[.](?= |$)/)?.[0] ?? text).replaceAll("`", "");

// What is not something to see comes last.
const components = catalog
  .map(({ group, entries }) => ({ group, entries: entries.filter((entry) => kindOf(entry) === "component") }))
  .filter(({ entries }) => entries.length > 0)
  .sort((a, b) => Number(a.entries[0].id === "labels") - Number(b.entries[0].id === "labels"));
const groups = components.map(({ group }) => group!);

/** The component itself, to look at only: the title below it is the link. */
function Preview({ entry }: { entry: CatalogEntry }) {
  const place = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const { density, language } = useToolbar();
  useEffect(() => {
    const observer = new IntersectionObserver(([{ isIntersecting }]) => isIntersecting && setNear(true), {
      rootMargin: "400px",
    });
    observer.observe(place.current!);
    return () => observer.disconnect();
  }, []);
  const Example = live[entry.id];
  return (
    <div ref={place} inert className="relative h-44 overflow-hidden bg-background">
      {!near ? null : entry.preview ? (
        // An open dialog or menu covers the whole page: it gets its own.
        <ScreenFrame
          story={`${addressOf(entry)}--${entry.preview}`}
          screen={entry.screen ?? "tablet"}
          title={entry.title}
          height={{ phone: 300, tablet: 425, desktop: 730 }[entry.screen ?? "tablet"]}
        />
      ) : (
        <Suspense fallback={<Skeleton className="m-4 h-10" />}>
          <DensityContext.Provider value={density}>
            <div data-density={density} lang={language} className={`origin-top-left p-6 ${entry.wide ? "w-[200%] scale-50" : "w-[143%] scale-70"}`}>
              <LabelsProvider language={language}>
                <Example />
              </LabelsProvider>
            </div>
          </DensityContext.Provider>
        </Suspense>
      )}
    </div>
  );
}

export function Gallery() {
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const words = plain(query).split(/\s+/).filter(Boolean);
  const found = components
    .filter((item) => !group || item.group === group)
    .map((item) => ({
      ...item,
      entries: item.entries.filter((entry) => {
        const text = plain(`${storyTitle(entry)} ${entry.description} ${entry.keywords}`);
        return words.every((word) => text.includes(word));
      }),
    }))
    .filter(({ entries }) => entries.length > 0);
  const count = found.reduce((sum, { entries }) => sum + entries.length, 0);
  return (
    <Unstyled>
      <article className="flex flex-col gap-8 text-foreground" lang="hu">
        <header className="flex flex-col gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">Komponensgaléria</h1>
          <p>Minden komponens, működés közben. A nevére kattintva a leírása nyílik meg.</p>
        </header>
        <div className="flex flex-col gap-4">
          <div className="max-w-md">
            <SearchInput label="Komponens keresése" placeholder="Például: dátum, törlés, táblázat" value={query} onSearch={setQuery} />
          </div>
          <div role="group" aria-label="Csoport" className="flex gap-2 overflow-x-auto p-1 sm:flex-wrap">
            {[null, ...groups].map((name) => (
              <Button
                key={name}
                type="button"
                size="xs"
                variant={group === name ? "secondary" : "ghost"}
                aria-pressed={group === name}
                onClick={() => setGroup(name)}
              >
                {name ?? "Mind"}
              </Button>
            ))}
          </div>
          <p role="status" className="text-sm text-muted-foreground">
            {count} komponens
          </p>
        </div>
        {count === 0 && (
          <EmptyState
            message={`Nincs találat erre: „${query}”.`}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setGroup(null);
                }}
              >
                Keresés törlése
              </Button>
            }
          />
        )}
        {found.map((item) => (
          <section key={item.group} className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">{item.group}</h2>
            <ul className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {item.entries.map((entry) => (
                <li
                  key={entry.id}
                  className="group relative flex min-w-0 flex-col gap-1 rounded-lg focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-4"
                >
                  <div className="mb-2 overflow-hidden rounded-lg border group-hover:border-foreground/40">
                    <Preview entry={entry} />
                  </div>
                  <h3 className="font-semibold">
                    {/* The whole tile opens the page. */}
                    <PageLink to={entry.id} className="outline-none group-hover:underline after:absolute after:inset-0">
                      {entry.title}
                    </PageLink>
                  </h3>
                  <p className="text-sm text-muted-foreground">{short(entry.description)}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </article>
    </Unstyled>
  );
}
