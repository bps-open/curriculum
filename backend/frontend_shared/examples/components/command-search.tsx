import { useState } from "react";
import { useLabels, CommandSearch, Input, useCommandNavigation } from "../../src";

function Results({ close }: { close: () => void }) {
  const en = useLabels().language === "en";
  const pages = [
    { title: "Button", href: "#/button" },
    { title: "Input", href: "#/input" },
    { title: "Sheet", href: "#/sheet" },
  ];

  const [query, setQuery] = useState("");
  const found = pages.filter(({ title }) => title.toLowerCase().includes(query.toLowerCase()));
  const { activeIndex, results, onKeyDown, reset } = useCommandNavigation(found.length);
  return (
    <div onKeyDown={onKeyDown}>
      <Input
        autoFocus
        aria-label={en ? "Find a page" : "Oldal keresése"}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          reset();
        }}
      />
      <div ref={results} className="mt-3 flex flex-col">
        {found.map(({ title, href }, index) => (
          <a
            key={href}
            href={href}
            onClick={close}
            className={`rounded-control p-3 ${index === activeIndex ? "bg-muted font-semibold" : ""}`}
          >
            {title}
          </a>
        ))}
      </div>
    </div>
  );
}

export default function CommandSearchExample() {
  return <CommandSearch>{(close) => <Results close={close} />}</CommandSearch>;
}
