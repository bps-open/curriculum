import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { Controls, DocsContext, Source, Story } from "@storybook/addon-docs/blocks";
import { ChevronDown, ExternalLink } from "lucide-react";
import { Button, Collapsible, CollapsibleContent, CollapsibleTrigger } from "../../src";

export type Screen = "phone" | "tablet" | "desktop";
type Prepared = ReturnType<React.ContextType<typeof DocsContext>["storyById"]>;

const screens: Record<Screen, { label: string; width: number; height: number }> = {
  phone: { label: "Telefon", width: 375, height: 720 },
  tablet: { label: "Tablet", width: 768, height: 800 },
  desktop: { label: "Asztali", width: 1320, height: 820 },
};

/** The toolbar's language and density, for the frames too. */
function useGlobals(story: Prepared) {
  const context = useContext(DocsContext);
  const [globals, setGlobals] = useState(() => context.getStoryContext(story).globals);
  useEffect(() => {
    const update = (event: { globals: typeof globals }) => setGlobals(event.globals);
    context.channel.on("globalsUpdated", update);
    return () => context.channel.off("globalsUpdated", update);
  }, [context.channel]);
  return globals;
}

export function useStoryUrl(story: Prepared) {
  const { density, language } = useGlobals(story);
  return `iframe.html?${new URLSearchParams({
    id: story.id,
    viewMode: "story",
    globals: `density:${density};language:${language}`,
  })}`;
}

/** A story in its own page, scaled down when the chosen screen is wider than the space. */
export function ScreenFrame({ story, screen, title }: { story: Prepared; screen: Screen; title: string }) {
  const { width, height: full } = screens[screen];
  // A single component would leave most of the screen empty.
  const height = (story.parameters.frameHeight as number | undefined) ?? full;
  const space = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setScale(Math.min(1, entry.contentRect.width / width)),
    );
    observer.observe(space.current!);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div ref={space} className="overflow-hidden bg-muted" style={{ height: height * scale }}>
      <iframe
        title={title}
        src={useStoryUrl(story)}
        loading="lazy"
        className="mx-auto block border-0 bg-background"
        style={{
          width,
          height,
          ...(scale < 1 && { transform: `scale(${scale})`, transformOrigin: "0 0" }),
        }}
      />
    </div>
  );
}

/** A live story, for a whole page with a screen width to choose, and its code. */
export function StoryPreview({ story, framed, screen = "desktop", playground }: { story: Prepared; framed?: boolean; screen?: Screen; /** Its props can be changed here. */ playground?: boolean }) {
  const [current, setCurrent] = useState<Screen>(screen);
  return (
    <div className="docs-story min-w-0 rounded-lg border">
      {framed && (
        <div className="flex flex-wrap items-center gap-2 border-b p-2" role="group" aria-label="Képernyőméret">
          {(Object.keys(screens) as Screen[]).map((name) => (
            <Button
              key={name}
              type="button"
              size="xs"
              variant={name === current ? "secondary" : "ghost"}
              aria-pressed={name === current}
              onClick={() => setCurrent(name)}
            >
              {screens[name].label}
            </Button>
          ))}
          <Button asChild size="xs" variant="ghost" className="ml-auto">
            <a href={`./?path=/story/${story.id}`} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              Külön lapon
            </a>
          </Button>
        </div>
      )}
      {framed ? (
        <ScreenFrame story={story} screen={current} title={`${story.name}: ${screens[current].label}`} />
      ) : (
        <div className="p-5">
          <Story of={story.moduleExport} />
        </div>
      )}
      <Fold label="Kód">
        <Source of={story.moduleExport} />
      </Fold>
      {playground && (
        <Fold label="Propok kipróbálása">
          <Controls of={story.moduleExport} />
        </Fold>
      )}
    </div>
  );
}

const Fold = ({ label, children }: { label: string; children: ReactNode }) => (
  <Collapsible className="border-t">
    <CollapsibleTrigger asChild>
      <Button type="button" variant="ghost" size="xs" className="group m-1">
        {label}
        <ChevronDown aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
      </Button>
    </CollapsibleTrigger>
    <CollapsibleContent className="overflow-x-auto border-t px-4">{children}</CollapsibleContent>
  </Collapsible>
);
