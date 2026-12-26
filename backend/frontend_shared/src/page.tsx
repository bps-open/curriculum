import { InsideMain, TabTitleSuffix } from "./main-landmark";
import { useLabels } from "./labels";
import { Children, createContext, isValidElement, useContext, useEffect, useId, type ReactNode } from "react";
import { MoreHorizontal, Search } from "lucide-react";
import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { Input } from "./input";
import { Tabs, TabsList, TabsTrigger } from "./tabs";
import { cn } from "./utils";

/*
 * Page types (docs: "Oldaltípusok a Next munkafelületén"). A screen picks a
 * type and fills four parts in a fixed order: Page.Header, Page.Toolbar,
 * Page.Body (Toolbar and Body optional). The type and the parts draw the
 * header, the toolbar and the spacing, so every screen of a type looks the
 * same and the look changes in one place. Screens do not draw their own <h1>
 * or <main>; the Next lint rule enforces it.
 */

export type PageType = "overview" | "list" | "detail" | "workbench" | "editor";

export type PageAction = {
  label: string;
  onSelect: () => void;
  disabled?: boolean;
};

export type WorkList = {
  id: string;
  label: string;
  /** A phone-width label when `label` would push the other lists off screen. */
  short?: string;
  count?: number;
};

// Worklists switch the contents of a single shared panel, outside the toolbar.
const WorkListPanel = createContext<{ id: string; active: string } | undefined>(undefined);

const ORDER = ["header", "toolbar", "body"] as const;
type Part = (typeof ORDER)[number];

function partOf(child: ReactNode): Part | undefined {
  if (!isValidElement(child)) return undefined;
  return (child.type as { pagePart?: Part }).pagePart;
}

/** The page frame: one <main>, the type's spacing; children are its parts in order. */
export function Page({
  type,
  className,
  children,
  ...props
}: {
  type: PageType;
  className?: string;
  children: ReactNode;
  "data-testid"?: string;
}) {
  const Container = useContext(InsideMain) ? "div" : "main";
  const panelId = useId();
  const parts = Children.toArray(children);
  const kinds = parts.map(partOf);
  if (kinds.some((kind) => kind === undefined))
    throw new Error("Page: only Page.Header, Page.Toolbar and Page.Body may be children.");
  if (kinds[0] !== "header") throw new Error("Page: Page.Header comes first and is required.");
  const positions = kinds.map((kind) => ORDER.indexOf(kind!));
  if (positions.some((at, i) => i > 0 && at <= positions[i - 1]))
    throw new Error("Page: the parts go in the order Header, Toolbar, Body, each once.");
  const toolbar = parts.find((part) => partOf(part) === "toolbar");
  const filters = isValidElement<{ lists?: WorkList[]; list?: string }>(toolbar)
    ? toolbar.props
    : undefined;
  const active = filters?.lists?.findIndex((item) => item.id === filters.list) ?? -1;
  const panel = active >= 0 && kinds.includes("body")
    ? { id: panelId, active: `${panelId}-tab-${active}` }
    : undefined;
  return (
    <Container
      data-page-type={type}
      className={cn(
        "flex w-full min-w-0 flex-col gap-3",
        type === "overview" && "gap-6",
        type === "editor" && "max-w-3xl",
        // The split view fills the screen below the bars; its panes scroll.
        type === "workbench" && "lg:h-[calc(100dvh-6.5rem)]",
        className,
      )}
      {...props}
    >
      <WorkListPanel.Provider value={panel}>
        {parts}
      </WorkListPanel.Provider>
    </Container>
  );
}

const MAX_SHOWN_ACTIONS = 2;

/**
 * The header: the object's kind above the title (detail, workbench, editor;
 * hidden on phones, where the back link says it), the title with an optional
 * count, one meta line (items joined with dots), at most one red primary
 * button and two outlined actions; further actions go into a "…" menu.
 */
function PageHeader({
  kind,
  title,
  count,
  statement = false,
  meta,
  primary,
  actions = [],
  tabTitle,
}: {
  kind?: ReactNode;
  title: ReactNode;
  count?: number;
  /** A sentence title ("Szia, Lilla."): the logo's red dot after it. */
  statement?: boolean;
  meta?: ReactNode[];
  /** The page's one red button. */
  primary?: ReactNode;
  actions?: PageAction[];
  /** The browser tab's title; defaults to the title when it is plain text. */
  tabTitle?: string;
}) {
  const labels = useLabels();
  const suffix = useContext(TabTitleSuffix);
  const tab = tabTitle ?? (typeof title === "string" ? title : undefined);
  useEffect(() => {
    if (!tab) return;
    const previous = document.title;
    document.title = suffix ? `${tab} · ${suffix}` : tab;
    return () => {
      document.title = previous;
    };
  }, [tab, suffix]);
  const items = (meta ?? []).filter((item) => item !== false && item != null && item !== "");
  const shown = actions.slice(0, MAX_SHOWN_ACTIONS);
  const more = actions.slice(MAX_SHOWN_ACTIONS);
  return (
    <header className="flex flex-col items-start gap-x-3 gap-y-1 md:flex-row">
      <div className="w-full min-w-0 flex-1">
        {kind && (
          <p className="hidden bps-overline text-xs font-semibold tracking-overline text-muted-foreground uppercase md:block">
            {kind}
          </p>
        )}
        <h1 className="text-xl leading-tight font-semibold text-balance break-words md:text-2xl">
          {title}
          {count !== undefined && (
            <span className="font-normal text-muted-foreground tabular-nums"> {count}</span>
          )}
          {statement && (
            <span className="text-primary" aria-hidden>
              .
            </span>
          )}
        </h1>
        {items.length > 0 && (
          <p className="flex min-w-0 flex-wrap gap-x-1.5 text-sm text-muted-foreground">
            {items.map((item, i) => (
              <span key={i} className="flex min-w-0 gap-x-1.5">
                {i > 0 && <span aria-hidden>·</span>}
                <span className="max-w-64 truncate">{item}</span>
              </span>
            ))}
          </p>
        )}
      </div>
      {(primary || actions.length > 0) && (
        <div className="flex flex-wrap items-center gap-2">
          {shown.map((action) => (
            <Button
              key={action.label}
              variant="outline"
              disabled={action.disabled}
              onClick={action.onSelect}
            >
              {action.label}
            </Button>
          ))}
          {more.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" aria-label={labels.moreActions}>
                  <MoreHorizontal aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {more.map((action) => (
                  <DropdownMenuItem
                    key={action.label}
                    disabled={action.disabled}
                    onSelect={action.onSelect}
                  >
                    {action.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          {primary}
        </div>
      )}
    </header>
  );
}
PageHeader.pagePart = "header" as const;

/**
 * Work lists with counts on the left, the search on the right, on one
 * hairline. Router-free: the app keeps `list` and `search` in the URL and
 * passes them in (Next: useWorkListSearch).
 */
function PageToolbar({
  lists,
  list,
  onListChange,
  search,
  searchLabel,
  onSearchChange,
  status,
}: {
  lists?: WorkList[];
  list?: string;
  onListChange?: (id: string) => void;
  search?: string;
  searchLabel?: string;
  onSearchChange?: (value: string) => void;
  /** Short text before the search, e.g. "3 találat". */
  status?: ReactNode;
}) {
  const labels = useLabels();
  const panel = useContext(WorkListPanel);
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2 border-b">
      {lists && lists.length > 0 && (
        <Tabs
          className="min-w-0 max-w-full pb-2 in-data-[density=admin]:pb-0"
          value={list}
          onValueChange={onListChange}
        >
          <TabsList aria-label={labels.worklists} className="self-start border-b-0">
            {lists.map((l, index) => (
              <TabsTrigger
                key={l.id}
                value={l.id}
                id={panel ? `${panel.id}-tab-${index}` : undefined}
                aria-controls={panel?.id}
                className="gap-1.5"
              >
                {l.short ? (
                  <>
                    <span className="sm:hidden">{l.short}</span>
                    <span className="hidden sm:inline">{l.label}</span>
                  </>
                ) : (
                  l.label
                )}
                {l.count !== undefined && (
                  <>
                    {" "}
                    <span className="font-medium text-muted-foreground tabular-nums">{l.count}</span>
                  </>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
      {onSearchChange && (
        <div className="flex w-full items-center gap-3 pb-2 md:ml-auto md:w-auto md:pb-1.5">
          {status && <span className="text-sm text-muted-foreground">{status}</span>}
          <label className="relative flex w-full items-center md:w-64">
            <Search
              className="pointer-events-none absolute left-3 size-4 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              aria-label={searchLabel ?? labels.search}
              placeholder={searchLabel ?? labels.search}
              className="pl-9"
              value={search ?? ""}
              onChange={(event) => onSearchChange(event.target.value)}
            />
          </label>
        </div>
      )}
    </div>
  );
}
PageToolbar.pagePart = "toolbar" as const;

/** The content: tables, lists and forms as white sheets on the grey work canvas. */
function PageBody({ className, children }: { className?: string; children: ReactNode }) {
  const panel = useContext(WorkListPanel);
  return (
    <div
      id={panel?.id}
      role={panel ? "tabpanel" : undefined}
      aria-labelledby={panel?.active}
      tabIndex={panel ? 0 : undefined}
      className={cn("flex min-w-0 flex-col gap-4", className)}
    >
      {children}
    </div>
  );
}
PageBody.pagePart = "body" as const;

Page.Header = PageHeader;
Page.Toolbar = PageToolbar;
Page.Body = PageBody;
