import { useContext, type ComponentProps, type ReactNode } from "react";
import { DocsContext, Markdown } from "@storybook/addon-docs/blocks";
import { docsPaths } from "../../examples/catalog";
import { expand, type Section } from "../../examples/sections";

/** Storybook opens it in the whole window; a new tab works too. */
export const pageLink = (id: string) => `./${docsPaths[id]}`;

export const linkClass = "font-medium text-link underline underline-offset-2 hover:no-underline";

/** A link in the whole window, not only in the page's frame. */
export function Anchor({ href = "", ...props }: ComponentProps<"a">) {
  const context = useContext(DocsContext);
  const internal = href.startsWith("./?path=");
  return (
    <a
      className={linkClass}
      {...props}
      href={href}
      onClick={(event) => {
        if (!internal || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
          return;
        event.preventDefault();
        context.channel.emit("navigateUrl", href);
      }}
    />
  );
}

export const PageLink = ({ to, ...props }: { to: string } & ComponentProps<"a">) => (
  <Anchor {...props} href={pageLink(to)} />
);

const overrides = {
  p: (props: ComponentProps<"p">) => <p {...props} className="max-w-[70ch]" />,
  ul: (props: ComponentProps<"ul">) => <ul {...props} className="flex max-w-[70ch] list-disc flex-col gap-2 pl-5" />,
  ol: (props: ComponentProps<"ol">) => <ol {...props} className="flex max-w-[70ch] list-decimal flex-col gap-2 pl-5" />,
  li: (props: ComponentProps<"li">) => <li {...props} className="pl-1 marker:text-muted-foreground" />,
  h2: (props: ComponentProps<"h2">) => <h2 {...props} className="mt-6 text-xl font-semibold" />,
  h3: (props: ComponentProps<"h3">) => <h3 {...props} className="mt-3 text-base font-semibold" />,
  a: ({ className: _, ...props }: ComponentProps<"a">) => <Anchor {...props} />,
  table: (props: ComponentProps<"table">) => (
    // On a phone the table scrolls in its own frame; the keyboard reaches it too.
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Táblázat">
      <table {...props} className="w-full border-collapse text-left text-sm" />
    </div>
  ),
  th: (props: ComponentProps<"th">) => <th {...props} className="border-b py-2 pr-4 align-top font-semibold" />,
  td: (props: ComponentProps<"td">) => <td {...props} className="border-b py-2 pr-4 align-top" />,
};

const inlineCode = "rounded-sm bg-muted px-1 py-0.5 text-[0.875em] [overflow-wrap:anywhere]";

/** Hungarian Markdown from the catalogue; `{id}` links to that page. */
export function Text({ children }: { children: string }) {
  return (
    <div className="flex flex-col gap-3 text-base">
      <Markdown options={{ forceBlock: true, overrides: { ...overrides, code: Code } }}>
        {expand(children, pageLink)}
      </Markdown>
    </div>
  );
}

function Code({ className, children }: { className?: string; children?: ReactNode }) {
  // A fenced block has a language or several lines.
  if (className || (typeof children === "string" && children.includes("\n")))
    return (
      <pre className="overflow-x-auto rounded-md bg-muted p-4 text-sm leading-6">
        <code>{children}</code>
      </pre>
    );
  return <code className={inlineCode}>{children}</code>;
}

const anchor = (title: string) => title.toLowerCase().replaceAll(/[^\p{L}\p{N}]+/gu, "-");

export function Heading({ children }: { children: string }) {
  return (
    <h2 id={anchor(children)} className="scroll-mt-6 text-xl font-semibold">
      {children}
    </h2>
  );
}

export function Sections({ sections }: { sections: Section[] }) {
  return sections.map(({ title, body }) => (
    <section key={title} className="flex min-w-0 flex-col gap-3">
      <Heading>{title}</Heading>
      <Text>{body}</Text>
    </section>
  ));
}
