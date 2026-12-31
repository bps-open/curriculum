import { Unstyled } from "@storybook/addon-docs/blocks";
import { entries, pages, type Comparison } from "../../examples/catalog";
import { Heading, PageLink, Text } from "./text";

const labels = { when: "Mikor", example: "Például", tradeoff: "Cserébe" } as const;

/** One question and its answers: columns on a wide screen, one below the other on a phone. */
export function ComparisonTable({ title, problem, options }: Comparison) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <Heading>{title}</Heading>
      <Text>{problem}</Text>
      <ul className="flex flex-col divide-y border-y">
        {options.map(({ id, ...answers }) => (
          <li key={id} className="grid gap-x-6 gap-y-3 py-4 lg:grid-cols-[10rem_repeat(3,minmax(0,1fr))]">
            <PageLink to={id} className="self-start font-semibold text-link underline underline-offset-2 hover:no-underline">
              {entries.find((entry) => entry.id === id)!.title}
            </PageLink>
            {(Object.keys(labels) as (keyof typeof labels)[]).map((key) => (
              <div key={key} className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm text-muted-foreground">{labels[key]}</span>
                <Text>{answers[key]}</Text>
              </div>
            ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** A group's first page. The texts are in examples/catalog/guides.ts. */
export function GuidePage({ id }: { id: string }) {
  const guide = pages.find((page) => page.id === id)!.guide!;
  return (
    <Unstyled>
      <article className="flex flex-col gap-10 text-foreground [overflow-wrap:anywhere]" lang="hu">
        <header className="flex flex-col gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight">{guide.title}</h1>
          <Text>{guide.description}</Text>
        </header>
        {guide.comparisons.map((comparison) => (
          <ComparisonTable key={comparison.title} {...comparison} />
        ))}
        <p className="text-sm text-muted-foreground">
          <a className="text-link underline underline-offset-2" href={`./guides/${id}.md`} target="_blank" rel="noreferrer">
            Az oldal Markdownban
          </a>
        </p>
      </article>
    </Unstyled>
  );
}
