import { Button } from "@bps/ui/react";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { previewPublicationTemplate, type PublicationSelection } from "./api";

export function PublicationHtmlPreview({
  code,
  publication,
  template,
  selection,
}: {
  code: string;
  publication: string;
  template: string;
  selection: PublicationSelection;
}) {
  const [requested, setRequested] = useState({ template, selection });
  const frame = useRef<HTMLIFrameElement>(null);
  const scroll = useRef<number | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(
      () => setRequested({ template, selection }),
      600,
    );
    return () => window.clearTimeout(timer);
  }, [template, selection]);
  const query = useQuery({
    queryKey: [
      "curriculum",
      code,
      "publication-preview",
      publication,
      requested,
      true,
    ],
    queryFn: ({ signal }) =>
      previewPublicationTemplate(
        code,
        publication,
        requested.template,
        requested.selection,
        signal,
      ),
    placeholderData: (previous) => previous,
    gcTime: 0,
    staleTime: 0,
    refetchOnWindowFocus: false,
    retry: false,
  });

  function jumpTo(id: string) {
    const doc = frame.current?.contentDocument;
    const root = doc?.scrollingElement;
    const target =
      id === "pillar" ? doc?.querySelector(".pillar") : doc?.getElementById(id);
    if (root && target) {
      root.scrollTop += target.getBoundingClientRect().top;
      scroll.current = root.scrollTop;
    }
  }

  function loaded() {
    const doc = frame.current?.contentDocument;
    const root = doc?.scrollingElement;
    if (!doc || !root) return;
    if (scroll.current === null) jumpTo("intro");
    else root.scrollTop = scroll.current;
    doc.addEventListener(
      "scroll",
      () => {
        scroll.current = root.scrollTop;
      },
      { passive: true },
    );
  }

  return (
    <section
      className="flex min-h-[420px] min-w-0 flex-col gap-2 lg:min-h-0"
      aria-label="HTML-előnézet"
    >
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="font-semibold">Élő HTML-előnézet</h3>
        {query.data && (
          <span className="text-sm text-muted-foreground">
            {query.data.revision}. közzétett revízió
          </span>
        )}
        {query.data && (
          <>
            {[
              ["cover", "Borító"],
              ["intro", "Bevezető"],
              ["contents", "Tartalom"],
            ]
              .filter(([block]) => selection.blocks.includes(block))
              .map(([block, label]) => (
                <Button
                  key={block}
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={() => jumpTo(block)}
                >
                  {label}
                </Button>
              ))}
            {selection.blocks.some((block) =>
              [
                "pillar_summary",
                "pillar_description",
                "general_goals",
                "stage_goals",
                "year_goals",
              ].includes(block),
            ) && (
              <Button
                type="button"
                size="xs"
                variant="outline"
                onClick={() => jumpTo("pillar")}
              >
                Pillér
              </Button>
            )}
          </>
        )}
      </div>
      {(query.isFetching ||
        requested.template !== template ||
        requested.selection !== selection) && (
        <p role="status" className="text-sm text-muted-foreground">
          Előnézet frissítése…
        </p>
      )}
      {query.error && (
        <p role="alert" className="text-sm text-destructive">
          {query.error.message}
        </p>
      )}
      {query.data && (
        <iframe
          ref={frame}
          title="Kiadvány HTML-előnézete"
          sandbox="allow-same-origin"
          srcDoc={query.data.html}
          onLoad={loaded}
          className="h-[55vh] min-w-0 w-full rounded-control border bg-white lg:h-[65vh] lg:min-h-[420px]"
        />
      )}
    </section>
  );
}
