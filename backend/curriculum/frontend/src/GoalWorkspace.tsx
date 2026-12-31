import {
  Button,
  Card,
  PublishBar,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useAutosave,
} from "@bps/ui/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, type Envelope, read, write } from "./api";
import {
  ErrorPanel,
  isSaveConflict,
  SaveConflict,
  useDirty,
  useSavedRefresh,
} from "./Content";
import { GoalGrid } from "./GoalGrid";
import { Provenance } from "./OriginLabels";
import {
  changedReferences,
  lastSaved,
  PublicationBadge,
  PublishDialog,
  useRevisionStates,
  WithdrawDialog,
} from "./Publication";
import { base as rootPath } from "./router";
import {
  goalTypeName,
  incompleteGoals,
  mergeStrand,
  noStage,
  type Outcome,
  placedGoals,
  takeGoal,
  withStage,
} from "./stage-goals";
import { StageGoalList } from "./StageGoalList";
import { useDraftHistory } from "./useDraftHistory";
import { ViewHeader } from "./ViewHeader";
import {
  descendants,
  type Document,
  type Entity,
  goalsOf as allGoalsOf,
  supportIndex,
} from "./workflow-model";

type Props = {
  code: string;
  pillar: string;
  stage: string;
  go: (view: string, changes?: Record<string, string>) => void;
  doc: Document;
};
type Loaded = { revision: number; strands: Entity[] };
/** A goal or a stage guide that was changed here and elsewhere too. */
type Conflict = { strand: string; goal?: string; stage?: string };

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

export function GoalWorkspace(props: Props) {
  const { doc, pillar, go } = props;
  const current = doc.entities.find(
    (e) => e.type === "strand" && e.id === pillar,
  );
  const supporters = supportIndex(doc);
  return (
    <div className="workflow-stack">
      <ViewHeader
        title="Pillér- és szakaszcélok"
        subtitle="Mit tudjon, mit értsen és mire legyen képes a gyerek? Minden cél mellett látható, hány modul dolgozik érte."
      />
      <div className="workflow-breadcrumbs">
        {current && (
          <Button
            variant="outline"
            onClick={() => go("goals", { pillar: "", stage: "", year: "" })}
          >
            Minden pillér
          </Button>
        )}
        <Button variant="outline" onClick={() => go("overview")}>
          Kurikulum és lefedettség
        </Button>
        <Button variant="outline" onClick={() => go("stages")}>
          Szakaszok
        </Button>
        <Button variant="outline" onClick={() => go("programmes")}>
          Tanulási ív
        </Button>
      </div>
      {current ? (
        // Another pillar or stage in the address starts a new editor.
        <Loader key={pillar + ":" + props.stage} {...props} />
      ) : (
        <div className="workflow-summary">
          {doc.entities
            .filter((e) => e.type === "strand")
            .map((p) => (
              <Card key={p.id}>
                <button
                  className="text-link text-left"
                  onClick={() => go("goals", { pillar: p.id })}
                >
                  {p.name}
                </button>
                <p>
                  {allGoalsOf(p).length} cél ·{" "}
                  {
                    allGoalsOf(p).filter((g) => supporters.has(g.reference))
                      .length
                  }{" "}
                  célhoz kapcsolódik modul
                </p>
                <p className="text-sm muted">{p.summary}</p>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}

/** The top level strand above this one, or the strand itself. */
function rootOf(doc: Document, id: string): string {
  const seen = new Set<string>();
  for (let at = id; ; ) {
    seen.add(at);
    const parent = doc.entities.find(
      (e) => e.type === "strand" && e.subStrands?.includes(at),
    );
    if (!parent || seen.has(parent.id)) return at;
    at = parent.id;
  }
}

function Loader(props: Props) {
  const { code, doc, pillar } = props;
  const [ids] = useState(() => [...descendants(doc, rootOf(doc, pillar))]);
  const load = useCallback(async (): Promise<Loaded> => {
    const items = await Promise.all(
      ids.map((id) =>
        read<Envelope<{ entity: Entity }>>(
          `${code}/entities/strand/${id}/`,
          true,
        ),
      ),
    );
    // The oldest revision: a save in between is then noticed and merged.
    return {
      revision: Math.min(...items.map((item) => item.revision)),
      strands: items.map((item) => item.data.entity),
    };
  }, [code, ids]);
  const loaded = useQuery({
    queryKey: ["goal-workspace", code, ids],
    queryFn: load,
    // The editor owns the data from here on; reopening reads it again.
    staleTime: Infinity,
    gcTime: 0,
  });
  const live = useQuery({
    queryKey: ["curriculum", code, "workflow-document", "internal"],
    queryFn: () => read<Document>(code + "/export/json/", "internal"),
  });
  if (loaded.error) return <ErrorPanel error={loaded.error} />;
  if (!loaded.data) return <p role="status">Célok betöltése…</p>;
  return (
    <Workspace
      {...props}
      initial={loaded.data}
      load={load}
      live={live.data?.entities}
    />
  );
}

function Workspace({
  code,
  pillar,
  stage: startStage,
  doc,
  initial,
  load,
  live,
}: Props & {
  initial: Loaded;
  load: () => Promise<Loaded>;
  /** The published entities, once they are known. */
  live?: Entity[];
}) {
  const client = useQueryClient();
  const history = useDraftHistory(initial.strands);
  const strands = history.value;
  const [original, setOriginal] = useState(initial.strands);
  // The next save may start before React renders the result of this one.
  const server = useRef(initial);
  const latest = useRef(strands);
  useEffect(() => {
    latest.current = strands;
  });
  function settle(next: Loaded) {
    server.current = next;
    setOriginal(next.strands);
  }
  const states = useRevisionStates(code);
  const [dialog, setDialog] = useState<"publish" | "discard">();
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<Error>();
  const [message, setMessage] = useState("");
  const [tab, setTab] = useState(
    () => new URLSearchParams(window.location.search).get("tab") ?? "list",
  );
  const stages = doc.vocabularies.stages ?? {};
  const order = Object.keys(stages);
  const root = strands[0];
  const [area, setArea] = useState(pillar === root.id ? "" : pillar);
  const [stage, setStage] = useState<string | undefined>(
    startStage === "unassigned" ? noStage : startStage || undefined,
  );
  // The list shows one strand; the grid can show all of them.
  const shown =
    strands.find((s) => s.id === area) ??
    strands.find((s) => s.stageOutcomes?.some((g: any) => g.outcomes?.length)) ??
    root;
  const incomplete = strands.some((s) => incompleteGoals(s).length);
  const undecided = conflicts.length > 0;
  const pauseReason = undecided
    ? "Ugyanazt más is módosította. Válassz fent a két változat közül, utána folytatjuk a mentést."
    : open
      ? "Fejezd be a megnyitott célt, utána folytatjuk a mentést."
      : incomplete
        ? "Van cél, amelynek nincs szövege. Egészítsd ki, utána folytatjuk a mentést."
        : "";
  const { status, savedAt, dirty, flush, markSaved } = useAutosave({
    value: strands,
    save,
    savedAt: lastSaved(
      states.data?.data,
      strands.map((s) => `strand/${s.id}`),
    ),
    isConflict: isSaveConflict,
    paused: !!pauseReason,
  });
  useEffect(() => {
    if (!undecided) markSaved(server.current.strands);
  }, [undecided, markSaved]);
  const leaving = useDirty(dirty || open);
  const refreshLater = useSavedRefresh(code);

  const published = useMemo(
    () =>
      live &&
      new Map(
        strands.map((s) => [
          s.id,
          placedGoals(
            live.find((e) => e.type === "strand" && e.id === s.id) ?? {},
          ),
        ]),
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the strand ids never change here
    [live],
  );
  function goalStatus(strand: string, goal: Outcome, at: string) {
    if (!published) return "";
    const before = published.get(strand)?.get(goal.id);
    if (!before) return "Új";
    return before.stage === at &&
      ["text", "chapter", "x-bps-goalType"].every(
        (field) => before.goal[field] === goal[field],
      )
      ? ""
      : "Javított";
  }
  const users = useMemo(() => {
    const names = new Map<string, Set<string>>();
    for (const [reference, ids] of supportIndex(doc))
      names.set(
        reference,
        new Set(
          [...ids].map(
            (id) =>
              doc.entities.find((e) => e.type === "unit" && e.id === id)
                ?.name ?? id,
          ),
        ),
      );
    return names;
  }, [doc]);

  function change(update: (strands: Entity[]) => Entity[]) {
    setMessage("");
    history.change(update);
  }
  /** Puts the unsaved changes on top of a newer saved version, goal by goal. */
  function rebase(next: Loaded) {
    const from = server.current.strands;
    const merge = (list: Entity[]) =>
      list.map((s, index) =>
        mergeStrand(from[index], s, next.strands[index], order),
      );
    const merged = merge(latest.current);
    const onto = (list: Entity[]) => merge(list).map((m) => m.result);
    history.rebase(onto, onto);
    settle(next);
    const found = merged.flatMap((m): Conflict[] => [
      ...m.goalConflicts.map((goal) => ({ strand: m.result.id, goal })),
      ...m.conflicts.map((field) => ({
        strand: m.result.id,
        stage: field.replace(/^stage:/, ""),
      })),
    ]);
    setConflicts(found);
    return { result: merged.map((m) => m.result), conflicts: found };
  }
  /** One automatic save. Rejects unless every goal reached the server. */
  async function save(value: Entity[]) {
    if (same(value, server.current.strands)) return;
    let revision = server.current.revision;
    try {
      for (let attempt = 1; ; attempt++) {
        const entities = value.filter(
          (s, index) => !same(s, server.current.strands[index]),
        );
        // Someone else may have saved the very same change.
        if (!entities.length) break;
        try {
          const result = await write(
            code + "/entities/",
            "PUT",
            server.current.revision,
            { entities },
          );
          revision = result.revision;
          break;
        } catch (e) {
          if (!(e instanceof ApiError && e.status === 409) || attempt === 4)
            throw e;
        }
        const next = await load();
        const merged = rebase(next);
        if (merged.conflicts.length) throw new SaveConflict();
        value = merged.result;
        revision = next.revision;
      }
    } catch (e) {
      if (!isSaveConflict(e)) setError(e as Error);
      throw e;
    }
    settle({ strands: value, revision });
    setError(undefined);
    refreshLater();
  }
  // A goal's draft belongs to its strand, so strands are published here.
  const items = strands.map((s) => ({
    reference: `strand/${s.id}`,
    name: s.name,
  }));
  const changed = changedReferences(states.data?.data, items);
  const changedItems = items.filter((item) => changed.includes(item.reference));
  const isLive = (reference: string) => !!states.data?.data[reference]?.live;
  async function openDialog(next: "publish" | "discard") {
    if (!(await flush()) && next !== "discard") return;
    await states.refetch();
    setDialog(next);
  }
  async function updateFromServer(text: string) {
    const next = await load();
    history.reset(next.strands);
    settle(next);
    markSaved(next.strands);
    setConflicts([]);
    setError(undefined);
    setMessage(text);
    void client.invalidateQueries({ queryKey: ["curriculum", code] });
  }
  function decide(conflict: Conflict, theirs: boolean) {
    if (theirs) {
      const saved = original.find((s) => s.id === conflict.strand)!;
      history.change((old) =>
        old.map((s) =>
          s.id !== conflict.strand
            ? s
            : conflict.goal
              ? takeGoal(s, conflict.goal, saved, order)
              : withStage(
                  s,
                  conflict.stage!,
                  {
                    summary: saved.stageOutcomes?.find(
                      (g: any) => g.stage === conflict.stage,
                    )?.summary,
                  },
                  order,
                ),
        ),
      );
    }
    setConflicts((old) => old.filter((c) => c !== conflict));
  }
  function describe(list: Entity[], conflict: Conflict) {
    const strand = list.find((s) => s.id === conflict.strand)!;
    if (!conflict.goal)
      return (
        strand.stageOutcomes?.find((g: any) => g.stage === conflict.stage)
          ?.summary || "Nincs irányelv"
      );
    const placed = placedGoals(strand).get(conflict.goal);
    if (!placed) return "Törölve";
    return [
      placed.goal.text,
      goalTypeName(placed.goal["x-bps-goalType"]),
      stages[placed.stage]?.name,
      placed.goal.chapter && "Fejezet: " + placed.goal.chapter,
      placed.goal["x-bps-note"] && "Megjegyzés: " + placed.goal["x-bps-note"],
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const blocked = undecided || dialog !== undefined;
  return (
    <Tabs
      value={tab}
      onValueChange={(next) => {
        if (
          open &&
          !window.confirm("A megnyitott cél nincs kész. Eldobod, amit beírtál?")
        )
          return;
        setTab(next);
        const url = new URL(window.location.href);
        url.searchParams.set("tab", next);
        window.history.replaceState(window.history.state, "", url);
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2>{root.name}</h2>
        <PublicationBadge
          state={
            states.data?.data[`strand/${root.id}`] && {
              ...states.data.data[`strand/${root.id}`],
              has_unpublished_changes: changed.length > 0,
            }
          }
        />
      </div>
      {root.summary && <p>{root.summary}</p>}
      <TabsList aria-label="A célok nézete">
        <TabsTrigger value="list">Lista</TabsTrigger>
        <TabsTrigger value="table">Táblázat</TabsTrigger>
      </TabsList>
      <ErrorPanel error={error} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Select
          aria-label="Terület"
          disabled={open}
          value={tab === "list" ? shown.id : area}
          onChange={(e) => setArea(e.target.value)}
        >
          {tab !== "list" && <option value="">Minden terület</option>}
          {strands.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} ({placedGoals(s).size})
            </option>
          ))}
        </Select>
        <Select
          aria-label="Szakasz"
          disabled={open}
          value={stage === undefined ? "all" : stage || "none"}
          onChange={(e) =>
            setStage(
              e.target.value === "all"
                ? undefined
                : e.target.value === "none"
                  ? noStage
                  : e.target.value,
            )
          }
        >
          <option value="all">Minden szakasz</option>
          {order.map((key) => (
            <option key={key} value={key}>
              {stages[key].name} ({stages[key].yearGroups.join("–")}. évfolyam)
            </option>
          ))}
          <option value="none">Szakasz nélkül</option>
        </Select>
      </div>
      {conflicts.length > 0 && (
        <section role="alert" className="flex flex-col gap-3 border p-4">
          <h3 className="font-semibold">
            Közben más is módosította. Melyik maradjon?
          </h3>
          {conflicts.map((conflict) => (
            <div
              key={conflict.strand + (conflict.goal ?? conflict.stage)}
              className="grid gap-3 border-t pt-3 text-sm sm:grid-cols-2"
            >
              {(
                [
                  ["A tiéd", strands, false],
                  ["A mentett", original, true],
                ] as const
              ).map(([label, list, theirs]) => (
                <div key={label} className="flex flex-col items-start gap-2">
                  <p className="font-semibold">{label}</p>
                  <p>{describe(list, conflict)}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => decide(conflict, theirs)}
                  >
                    Ez maradjon
                  </Button>
                </div>
              ))}
            </div>
          ))}
        </section>
      )}
      <TabsContent value="list" className="flex flex-col gap-4" tabIndex={-1}>
        <Provenance entity={shown} field="stageOutcomes" />
        <StageGoalList
          key={shown.id}
          code={code}
          strand={shown}
          doc={doc}
          only={stage}
          disabled={blocked}
          status={goalStatus}
          onEditingChange={setOpen}
          onChange={(update) =>
            change((old) => old.map((s) => (s.id === shown.id ? update(s) : s)))
          }
        />
      </TabsContent>
      <TabsContent value="table" tabIndex={-1}>
        <GoalGrid
          strands={strands}
          doc={doc}
          users={users}
          area={area}
          stage={stage}
          disabled={blocked}
          status={goalStatus}
          published={(strand, id) => published?.get(strand)?.get(id)?.goal}
          onChange={change}
        />
      </TabsContent>
      <PublishBar
        label="Célok mentése"
        savedAt={savedAt}
        notice={message}
        state={
          status !== "saved"
            ? status
            : changed.length || !states.data
              ? "draft"
              : "published"
        }
        hasPublished={
          states.data &&
          (changed.length ? changed : items.map((item) => item.reference)).some(isLive)
        }
        message={
          status === "failed"
            ? `A mentést nem sikerült visszaigazolni: ${error?.message ?? ""} A módosításaid megmaradtak, újra próbáljuk.`
            : pauseReason || undefined
        }
        onPublish={() => void openDialog("publish")}
        onPreview={async () => {
          if (!(await flush())) return;
          leaving();
          window.location.assign(
            `${rootPath(code, false)}strand/${shown.id}/?scope=preview`,
          );
        }}
        onDiscard={
          changed.length > 0 && changed.every(isLive)
            ? () => void openDialog("discard")
            : undefined
        }
        onUndo={history.undo}
        canUndo={!blocked && !open && history.canUndo}
        onRedo={history.redo}
        canRedo={!blocked && !open && history.canRedo}
      />
      {dialog === "publish" && (
        <PublishDialog
          code={code}
          initial={changed}
          candidates={changedItems}
          close={() => setDialog(undefined)}
          done={() => updateFromServer("Közzétéve.")}
        />
      )}
      {dialog === "discard" && (
        <WithdrawDialog
          code={code}
          action="discard"
          items={changedItems}
          close={() => setDialog(undefined)}
          done={() => updateFromServer("Piszkozat elvetve.")}
        />
      )}
    </Tabs>
  );
}
