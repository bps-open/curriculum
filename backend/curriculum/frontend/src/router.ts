import { useSyncExternalStore } from "react";
import { entityView } from "./model";
import { readingScope } from "./api";
let currentPath =
  window.location.pathname + window.location.search + window.location.hash;
const subscribe = (notify: () => void) => {
  const listener = (event: PopStateEvent) => {
    if (!event.state?.curriculumApproved && !canNavigate()) {
      window.history.pushState({}, "", currentPath);
      return;
    }
    currentPath =
      window.location.pathname + window.location.search + window.location.hash;
    notify();
  };
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
};
export function useLocation() {
  const location = useSyncExternalStore(
    subscribe,
    () =>
      window.location.pathname + window.location.search + window.location.hash,
  );
  const url = new URL(location, window.location.origin);
  const parts = url.pathname.split("/").filter(Boolean);
  return {
    code: decodeURIComponent(parts[2] ?? ""),
    kind: parts[3] ?? "",
    slug: parts[4] ?? "",
    fragment: decodeURIComponent(url.hash.slice(1)),
    view:
      url.searchParams.get("view") ??
      (parts[3] ? entityView(parts[3]) : "browse-overview"),
    pillar: url.searchParams.get("pillar") ?? "",
    stage: url.searchParams.get("stage") ?? "",
    year: url.searchParams.get("year") ?? "",
    query: url.searchParams.get("q") ?? "",
    search: url.search,
  };
}
export function navigate(path: string) {
  if (!canNavigate()) return;
  const url = new URL(path, window.location.origin);
  if (url.origin !== window.location.origin)
    throw new Error("External navigation is not allowed");
  const scroll =
    document.getElementById("workspace")?.scrollTop ?? window.scrollY;
  window.history.replaceState(
    { ...window.history.state, curriculumScroll: scroll },
    "",
  );
  const sameContent =
    url.pathname === window.location.pathname &&
    url.search === window.location.search;
  window.history.pushState(
    { curriculumScroll: sameContent ? scroll : 0 },
    "",
    url.pathname + url.search + url.hash,
  );
  window.dispatchEvent(
    new PopStateEvent("popstate", { state: { curriculumApproved: true } }),
  );
}
export function base(code: string, editing: boolean) {
  return (
    "/curriculum/" +
    (editing ? "editor" : "browse") +
    "/" +
    (code ? encodeURIComponent(code) + "/" : "")
  );
}
const guards = new Set<() => boolean>();
export function guardNavigation(guard: () => boolean) {
  guards.add(guard);
  return () => {
    guards.delete(guard);
  };
}
export function canNavigate() {
  return [...guards].every((guard) => guard());
}

/** Turn same-mode curriculum links into client-side navigation.
 *
 * A full page load would rebuild the whole curriculum document on the server,
 * refetch the catalog, the learning map and the export. Links that switch
 * between the editor and the public browser keep their full reload because the
 * mode and permissions are decided by the server render.
 */
export function installLinkHandling() {
  const app = document.getElementById("curriculum-app");
  const mode = app?.dataset.mode;
  document.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = event.target as Element | null;
    const anchor = target?.closest?.("a[href]");
    if (!(anchor instanceof HTMLAnchorElement)) return;
    if (anchor.target && anchor.target !== "_self") return;
    if (anchor.hasAttribute("download")) return;
    const url = new URL(anchor.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    if (!url.pathname.startsWith("/curriculum/")) return;
    if (mode && !url.pathname.startsWith(`/curriculum/${mode}/`)) return;
    if (mode === "browse" && readingScope(url.search) !== readingScope(window.location.search)) return;
    // Same-document fragments (the skip link, in-page goal anchors) are native
    // browser behavior: pushState does not scroll or move focus to the target.
    if (
      url.hash &&
      url.pathname === window.location.pathname &&
      url.search === window.location.search
    )
      return;
    event.preventDefault();
    navigate(url.pathname + url.search + url.hash);
  });
}
