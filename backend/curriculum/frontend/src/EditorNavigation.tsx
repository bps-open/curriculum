import { Fragment, useEffect, useState, type ReactNode } from "react";
import { NavigationItem } from "@bps/ui/react";
import {
  BookOpen,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Home,
  FileText,
  Layers,
  ListTree,
  Settings,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { entityView, views } from "./model";

const stacked = () => !!window.matchMedia?.("(max-width: 760px)").matches;

type Section = { label: string; icon: LucideIcon; pages: [string, string?][] };

/** The editor menu. Every workspace view belongs to exactly one section. */
export const sections: Section[] = [
  { label: "Áttekintés", icon: Home, pages: [["overview"]] },
  {
    label: "Tananyag (modulok)",
    icon: Layers,
    pages: [
      ["programmes"],
      ["browse-overview", "Modulok"],
      ["eq-tablazat", "EQ szerkesztői táblázat"],
    ],
  },
  {
    label: "Tanterv",
    icon: ListTree,
    pages: [
      ["plan"],
      ["pillars"],
      ["stage-directory"],
      ["goal-directory"],
      ["goals"],
      ["stages", "Szakaszok tartalma"],
      ["learning-arc"],
      ["prerequisites"],
      ["mapping"],
      ["map"],
      ["outcomes"],
      ["progression"],
    ],
  },
  { label: "Eszközök", icon: Wrench, pages: [["tools"]] },
  {
    label: "Fogalmak · Tudástár",
    icon: BookOpen,
    pages: [["concept-directory"], ["concepts"], ["glossary"]],
  },
  { label: "Kiadványok", icon: FileText, pages: [["publications"]] },
  { label: "Teendők", icon: CheckCheck, pages: [["tasks"]] },
  {
    label: "Beállítások",
    icon: Settings,
    pages: [
      ["metadata"],
      ["publication", "Közzé nem tett módosítások"],
      ["history"],
    ],
  },
];

function menuPage(view: string) {
  if (view === "timeline") return "programmes";
  if (view === "module-directory" || view === "implementations") return "browse-overview";
  return view;
}

export const sectionOf = (view: string) =>
  sections.find((section) =>
    section.pages.some(([page]) => page === menuPage(view)),
  );

/** An open item keeps the menu on its own section, wherever it was opened from. */
export const menuView = (view: string, kind?: string) =>
  kind && sectionOf(view) !== sectionOf(entityView(kind))
    ? menuPage(entityView(kind))
    : menuPage(view);

type Props = {
  view: string;
  showEq?: boolean;
  open: (view: string) => void;
  /** Shown right under its page, e.g. the curriculum tree under "plan". */
  under?: { page: string; content: ReactNode };
};

export function SectionMenu({ view, open, under, showEq = false }: Props) {
  const current = sectionOf(view);
  // The open item's section unfolds; tapping it again folds it away. On a
  // phone the menu sits above the content, so it starts folded there.
  const [folded, setFolded] = useState(stacked);
  useEffect(() => setFolded(stacked()), [current]);
  return (
    <nav className="context-nav" aria-label="Kurikulum menüje">
      {sections.map((section) => {
        const { label, icon: Icon, pages } = section;
        const active = current === section;
        const nested = pages.length > 1;
        const expanded = active && nested && !folded;
        return (
          <div key={label} className="flex flex-col gap-1">
            {/* Only the deepest visible item of the open path is highlighted. */}
            <NavigationItem
              active={active && !expanded}
              className={expanded ? "font-bold text-foreground" : undefined}
              aria-current={active ? (nested ? "true" : "page") : undefined}
              aria-expanded={nested ? expanded : undefined}
              onClick={() =>
                active && nested ? setFolded(!folded) : open(pages[0][0])
              }
            >
              <Icon size={18} aria-hidden />
              <span className="flex-1">{label}</span>
              {nested &&
                (expanded ? (
                  <ChevronDown size={14} aria-hidden />
                ) : (
                  <ChevronRight size={14} aria-hidden />
                ))}
            </NavigationItem>
            {expanded && (
              <div className="context-nav-pages">
                {pages
                  .filter(([page]) => showEq || page !== "eq-tablazat")
                  .map(([page, title]) => {
                    const current =
                      page === menuPage(view);
                    const parent = current && under?.page === page;
                    return (
                      <Fragment key={page}>
                        <NavigationItem
                          active={current && !parent}
                          {...(parent && { "aria-current": "true" as const })}
                          className={
                            parent ? "font-bold text-foreground" : undefined
                          }
                          onClick={() => open(page)}
                        >
                          {title ?? views[page]}
                        </NavigationItem>
                        {under?.page === page && under.content}
                      </Fragment>
                    );
                  })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
