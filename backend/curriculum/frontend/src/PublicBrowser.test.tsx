import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import {
  PublicModules,
  PublicArticle,
  PublicOutcome,
  publicHref,
} from "./PublicBrowser";
import { data, doc } from "./directory-fixture";
afterEach(cleanup);
const source = {
  ...doc,
  entities: [
    ...doc.entities,
    {
      type: "unit",
      id: "second",
      name: "Második modul",
      yearGroup: 1,
      term: 2,
      lessons: ["one"],
    },
    { type: "unit", id: "first", name: "Első modul", yearGroup: 1, term: 1 },
    { type: "unit", id: "later", name: "Későbbi modul", yearGroup: 2 },
    {
      type: "programme",
      id: "sequence",
      name: "Éves ív",
      yearGroups: [1],
      units: ["second", "first"],
    },
  ],
};
it("offers compact module links in recorded programme order and counts only the selected year", () => {
  render(
    <PublicModules
      data={data}
      doc={source}
      code="TEST"
      search="?dy=1&view=browse-overview"
    />,
  );
  const list = screen.getByRole("list");
  expect(
    within(list)
      .getAllByRole("link")
      .filter((a) => a.classList.contains("public-unit-title"))
      .map((a) => a.textContent),
  ).toEqual(["Második modul", "Első modul"]);
  expect(screen.getByText("2 modul a szűrésben")).toBeInTheDocument();
  expect(screen.queryByText("Későbbi modul")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Második modul" })).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/unit/second/?dy=1&view=browse-overview",
  );
  expect(screen.getByRole("link", { name: "2. évfolyam" })).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/?dy=2&view=browse-overview",
  );
});
it("shows a chapter once per consecutive run and keeps individual goal links", () => {
  const entity = {
    type: "unit",
    id: "test",
    name: "Modul",
    learningOutcomes: [
      { id: "lo-1", chapter: "Érzések", text: "Felismeri" },
      { id: "lo-2", chapter: "Érzések", text: "Megnevezi" },
      { id: "lo-3", text: "Segítséget kér" },
      { id: "lo-4", chapter: "Érzések", text: "Megosztja" },
    ],
  };
  render(<PublicArticle entity={entity} doc={source} code="TEST" search="" />);
  expect(screen.getAllByRole("heading", { name: "Érzések" })).toHaveLength(2);
  expect(screen.getAllByText("Érzések")).toHaveLength(2);
  const first = document.getElementById("lo-1")!.parentElement!;
  expect(within(first).getAllByRole("listitem")).toHaveLength(2);
  expect(first.previousElementSibling).toHaveTextContent("Érzések");
  expect(first).not.toHaveTextContent("Segítséget kér");
  expect(screen.getAllByRole("link", { name: /Eredmény és kapcsolatai/ })).toHaveLength(4);
  expect(document.getElementById("lo-2")).toHaveTextContent("Megnevezi");
});

it("keeps source evidence separate while rendering real lesson links, goal contributions and rubric tables", () => {
  render(
    <PublicArticle
      entity={{
        type: "unit",
        id: "test",
        name: "Modul",
        body: "Szerzői szöveg",
        description: "További leírás",
        source: "Craft export",
        learningOutcomes: [
          { id: "lo", text: "Felismeri", supports: ["strand/learning#two"] },
        ],
        lessons: ["one", { placeholder: true }],
        rubric: [{ criterion: "Felismerés", description: "Megnevezi" }],
        assessmentTasks: ["Értékelési feladat"],
      }}
      data={data}
      backlinks={[{ reference: "unit/second", name: "Kapcsolódó modul" }]}
      doc={source}
      code="TEST"
      search="?dy=1"
    />,
  );
  expect(screen.getByRole("table")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "strand/learning#two" }),
  ).toHaveAttribute("href", "/curriculum/browse/TEST/strand/learning/#two");
  expect(screen.getByRole("link", { name: /one/ })).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/lesson/one/?dy=1&unit=test",
  );
  expect(
    screen.getByRole("link", { name: "Kapcsolódó modul" }),
  ).toHaveAttribute("href", "/curriculum/browse/TEST/unit/second/?dy=1");
  expect(screen.getByText("További leírás")).toBeInTheDocument();
  expect(screen.getByText("Értékelési feladat")).toBeVisible();
  expect(screen.getByText("Craft export").closest("#sources")).toHaveAttribute(
    "id",
    "sources",
  );
});
it("preserves filters and fragments for shareable native website links", () => {
  expect(
    publicHref("BPS-JOLLET", "?dy=1&dp=eq", { dy: "2" }, "strand/eq#k-1"),
  ).toBe("/curriculum/browse/BPS-JOLLET/strand/eq/?dy=2&dp=eq#k-1");
});

it("explains pillar ownership without claiming that same-pillar modules contribute to this goal", () => {
  const pillarNode = data.nodes.find(
    (n) => n.reference === "strand/feedback#one",
  )!;
  render(
    <PublicOutcome
      node={pillarNode}
      data={data}
      doc={{
        ...source,
        entities: [
          ...source.entities,
          {
            type: "unit",
            id: "unmapped",
            name: "Csak azonos pillér",
            strands: ["feedback"],
            learningOutcomes: [{ id: "lo", text: "Saját modulcél" }],
          },
        ],
      }}
      code="TEST"
      search="?dy=5"
    />,
  );
  expect(screen.getByText("Fejlesztési területi cél · Készség")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Fejlesztési terület: Visszajelzés" }),
  ).toHaveAttribute("href", "/curriculum/browse/TEST/strand/feedback/?dy=5");
  expect(
    screen.getByText(/Ehhez a célhoz még nincs moduleredmény/),
  ).toBeVisible();
  expect(screen.queryByText(/Csak azonos pillér/)).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Visszajelzés modulvázai →" }),
  ).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/strand/feedback/?dy=5",
  );
});
it("opens an outcome deep link as its own contextual page and shows explicit module contributions", () => {
  const node = data.nodes.find((n) => n.reference === "strand/feedback#one")!;
  const owner = {
    ...doc.entities.find((e) => e.id === "feedback")!,
    outcomes: [{ id: "one", text: node.name, kind: "skill" }],
  };
  const module = {
    type: "unit",
    id: "mapped",
    name: "Összerendelt modul",
    learningOutcomes: [
      { id: "lo", text: "A modul saját célja", supports: [node.reference] },
    ],
  };
  const source = { ...doc, entities: [owner, module] };
  render(
    <PublicArticle
      entity={owner}
      fragment="one"
      data={data}
      doc={source}
      code="TEST"
      search="?view=goal-directory"
    />,
  );
  expect(
    screen.getByRole("heading", { level: 1, name: node.name }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("heading", { level: 1, name: "Visszajelzés" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("link", {
      name: "Összerendelt modul · A modul saját célja",
    }),
  ).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/unit/mapped/?view=goal-directory#lo",
  );
});
it("distinguishes a module's own goal from the pillar goal it supports and does not borrow the URL's year", () => {
  const node = {
    reference: "unit/module#lo",
    owner: "unit/module",
    name: "Modul saját célja",
    type: "outcome" as const,
    pillars: ["feedback"],
    years: [],
    supports: ["strand/feedback#one"],
  };
  const module = {
    type: "unit",
    id: "module",
    name: "Tanulási modul",
    learningOutcomes: [{ id: "lo", text: node.name, supports: node.supports }],
  };
  render(
    <PublicArticle
      entity={module}
      fragment="lo"
      data={{ ...data, nodes: [...data.nodes, node] }}
      doc={{ ...doc, entities: [...doc.entities, module] }}
      code="TEST"
      search="?dy=5"
    />,
  );
  expect(screen.getByText("Modulcél · Tanulási eredmény")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Modul: Tanulási modul" }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/még nincs pedagógiai szakasz vagy évfolyam rögzítve/),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Visszajelzésből tanul" }),
  ).toHaveAttribute(
    "href",
    "/curriculum/browse/TEST/strand/feedback/?dy=5#one",
  );
});
