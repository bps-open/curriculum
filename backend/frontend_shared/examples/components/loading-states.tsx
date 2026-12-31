import { useEffect, useState } from "react";
import { CircleAlert } from "lucide-react";
import {
  useLabels,
  Alert,
  AlertDescription,
  AlertTitle,
  Button,
  EmptyState,
  List,
  ListRow,
  Skeleton,
} from "../../src";

type State = "loading" | "ready" | "empty" | "noResult" | "error" | "stale";

/** One view: its frame and title stay, only the content changes. */
function Modules({ initial }: { initial: State }) {
  const en = useLabels().language === "en";
  const [state, setState] = useState(initial);
  const [retrying, setRetrying] = useState(false);
  useEffect(() => {
    if (!retrying) return;
    const timer = setTimeout(() => {
      setRetrying(false);
      setState("ready");
    }, 1200);
    return () => clearTimeout(timer);
  }, [retrying]);
  const retry = () => {
    // What is already on the page stays there while it loads again.
    if (state === "error") setState("loading");
    setRetrying(true);
  };

  if (state === "loading")
    return (
      <div role="status" className="flex flex-col divide-y">
        <span className="sr-only">{en ? "Loading modules" : "Modulok betöltése"}</span>
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex min-h-14 items-center justify-between gap-6">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-16" />
          </div>
        ))}
      </div>
    );
  if (state === "empty")
    return (
      <EmptyState
        message={en ? "There are no modules yet." : "Még nincs modul."}
        action={
          <Button size="xs" onClick={() => setState("ready")}>
            {en ? "Create the first one" : "Létrehozom az elsőt"}
          </Button>
        }
      />
    );
  if (state === "noResult")
    return (
      <EmptyState
        message={en ? "No module for “geometry”." : "Nincs találat erre: „geometria”."}
        action={
          <Button size="xs" variant="secondary" onClick={() => setState("ready")}>
            {en ? "Clear search" : "Keresés törlése"}
          </Button>
        }
      />
    );
  if (state === "error")
    return (
      <EmptyState
        message={en ? "Unable to load the modules." : "Nem sikerült betölteni a modulokat."}
        action={
          <Button size="xs" variant="outline" onClick={retry}>
            {en ? "Try again" : "Újrapróbálom"}
          </Button>
        }
      />
    );
  return (
    <div className="flex flex-col gap-2">
      {state === "stale" && (
        <Alert variant="warning">
          <CircleAlert aria-hidden />
          <AlertTitle>{en ? "This list is from 14:02" : "Ez a lista 14:02-kor frissült"}</AlertTitle>
          <AlertDescription>
            {en ? "Unable to refresh it." : "Most nem sikerült frissíteni."}
            <Button size="xs" variant="outline" className="mt-2" disabled={retrying} onClick={retry}>
              {retrying ? (en ? "Refreshing…" : "Frissítés…") : en ? "Try again" : "Újrapróbálom"}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      <List>
        {(en ? ["Emotions", "Relationships", "Decisions"] : ["Érzelmek", "Kapcsolatok", "Döntések"]).map(
          (name, index) => (
            <ListRow
              key={name}
              title={`${en ? "Example" : "Test"} ${name}`}
              aside={en ? `${index + 4} sessions` : `${index + 4} foglalkozás`}
            />
          ),
        )}
      </List>
    </div>
  );
}

export default function LoadingStatesExample() {
  const en = useLabels().language === "en";
  const states: [State, string][] = [
    ["loading", en ? "Loading" : "Betöltés"],
    ["ready", en ? "Ready" : "Kész"],
    ["empty", en ? "No data yet" : "Még nincs adat"],
    ["noResult", en ? "No result" : "Nincs találat"],
    ["error", en ? "Unable to load" : "Sikertelen betöltés"],
    ["stale", en ? "Unable to refresh" : "Sikertelen frissítés"],
  ];
  return (
    <div className="grid gap-x-8 gap-y-10 md:grid-cols-2">
      {states.map(([state, title]) => (
        <section key={state} className="flex min-w-0 flex-col gap-2">
          <h3 className="border-b pb-2 text-sm font-semibold">{title}</h3>
          <Modules initial={state} />
        </section>
      ))}
    </div>
  );
}
