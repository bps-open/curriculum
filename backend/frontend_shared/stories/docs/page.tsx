/// <reference types="vite/client" />
import { useContext } from "react";
import { ArgTypes, DocsContext, Unstyled, useOf } from "@storybook/addon-docs/blocks";
import { SOURCE_URL, addressOf, entries, kindOf, sourcesOf } from "../../examples/catalog";
import { choiceOf, detailsOf, introOf } from "../../examples/sections";
import { ComparisonTable } from "./guide";
import { StoryPreview, type Screen } from "./preview-frame";
import { Heading, Sections, Text, linkClass } from "./text";

const details = import.meta.glob<string>("../*.md", { eager: true, query: "?raw", import: "default" });

/** Every catalogue entry's page, in the same order. The texts are in examples/catalog/. */
export function EntryPage() {
  const context = useContext(DocsContext);
  const { preparedMeta } = useOf("meta", ["meta"]);
  const entry = entries.find((item) => addressOf(item) === preparedMeta.id);
  if (!entry) throw new Error(`No catalogue entry for ${preparedMeta.title}`);
  // As in Storybook's own page: a story tagged "!autodocs" only stands in the menu.
  const [primary, ...states] = context.componentStories().filter(({ tags }) => tags.includes("autodocs"));
  const choice = choiceOf(entry);
  // `screen`: what differs on that width can only be seen in a frame of its own.
  const screenOf = (story: typeof primary) => story.parameters.screen as Screen | undefined;
  const playground = states.find((story) => Object.keys(story.initialArgs).length > 0 && !screenOf(story));
  // Phone screens fit next to each other.
  const pairs = entry.framed && entry.screen === "phone" && states.every((story) => screenOf(story) !== "desktop");
  return (
    <Unstyled>
      <article className="flex flex-col gap-10 text-foreground [overflow-wrap:anywhere]" lang="hu">
        <header className="flex flex-col gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">{entry.title}</h1>
          <Text>{entry.description}</Text>
        </header>
        <Sections sections={introOf(entry)} />
        <StoryPreview story={primary} framed={entry.framed} screen={entry.screen} />
        {entry.comparison && <ComparisonTable {...entry.comparison} />}
        {choice.length > 0 && (
          <div className="grid gap-x-10 gap-y-8 lg:grid-cols-2">
            <Sections sections={choice} />
          </div>
        )}
        {states.length > 0 && (
          <section className="flex min-w-0 flex-col gap-6">
            <Heading>Változatok és állapotok</Heading>
            <div className={(entry.wide || entry.framed) && !pairs ? "flex flex-col gap-8" : "grid gap-x-6 gap-y-8 lg:grid-cols-2"}>
            {states.map((story) => (
              <div
                key={story.id}
                className={`flex min-w-0 flex-col gap-2 ${screenOf(story) && !pairs ? "lg:col-span-full" : ""}`}
              >
                <h3 className="text-base font-semibold">{story.name}</h3>
                {story.parameters.docs?.description?.story && (
                  <Text>{story.parameters.docs.description.story}</Text>
                )}
                <StoryPreview
                  story={story}
                  framed={entry.framed || Boolean(screenOf(story))}
                  screen={screenOf(story) ?? entry.screen}
                  playground={story === playground}
                />
              </div>
            ))}
            </div>
          </section>
        )}
        {entry.details && <Text>{details[`../${entry.details}`]}</Text>}
        <Sections sections={detailsOf(entry)} />
        <section className="flex min-w-0 flex-col gap-3">
          {preparedMeta.component && <Heading>React API</Heading>}
          {preparedMeta.component && <ArgTypes of={preparedMeta.component} />}
          <p className="text-sm text-muted-foreground">
            {sourcesOf(entry).length > 0 && "Forrás: "}
            {sourcesOf(entry).map((name) => (
              <span key={name}>
                <a className={linkClass} href={`${SOURCE_URL}/src/${name}.tsx`}>{`${name}.tsx`}</a>
                {" · "}
              </span>
            ))}
            <a className={linkClass} href={`./${kindOf(entry)}s/${entry.id}.md`} target="_blank" rel="noreferrer">
              Az oldal Markdownban
            </a>
          </p>
        </section>
      </article>
    </Unstyled>
  );
}
