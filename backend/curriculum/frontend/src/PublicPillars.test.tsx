import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PublicPillars, pillarHierarchy } from "./PublicPillars";
import { data, doc } from "./directory-fixture";
import { publicHref } from "./PublicBrowser";
afterEach(cleanup);
it("renders real parents and children as nested lists in recorded root order", () => {
  render(
    <PublicPillars
      data={data}
      doc={{ ...doc, curriculum: { ...doc.curriculum, name: "Jóllét" } }}
      search=""
      href={(patch, ref) => publicHref("TEST", "", patch, ref)}
    />,
  );
  const children = screen.getByRole("list", { name: "Tanulás alárendelt elemei" });
  expect(
    within(children).getByRole("link", { name: "Visszajelzés" }),
  ).toHaveAttribute("href", "/curriculum/browse/TEST/strand/feedback/");
  expect(screen.getAllByRole("link", { name: "Visszajelzés" })).toHaveLength(1);
  expect(
    within(children).getByRole("link", { name: "1 saját cél →" }),
  ).toHaveAttribute("href", "/curriculum/browse/TEST/strand/feedback/");
  expect(screen.getByText("Pillér", { exact: true })).toBeInTheDocument();
  expect(within(children).getByText("Fejlesztési terület")).toBeInTheDocument();
  expect(screen.getByText("Tantárgy")).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Jóllét" })).toBeInTheDocument();
  expect(screen.getByText("1 alárendelt elem")).toBeInTheDocument();
  expect(within(children).getByText(/Szülő:/)).toBeInTheDocument();
});
it("keeps a non-matching parent around a matching descendant during search", () => {
  render(
    <PublicPillars
      data={data}
      doc={doc}
      search="?dq=Visszajelzés"
      href={(patch, ref) => publicHref("TEST", "?dq=Visszajelzés", patch, ref)}
    />,
  );
  expect(screen.getAllByRole("link", { name: "Tanulás" })).toHaveLength(2);
  expect(screen.getByText(/a találat szülője/)).toBeInTheDocument();
  expect(
    within(screen.getByRole("list", { name: "Tanulás alárendelt elemei" })).getByRole(
      "link",
      { name: "Visszajelzés" },
    ),
  ).toBeInTheDocument();
});
it("keeps three levels and tolerates duplicate paths or cycles in malformed input", () => {
  const pillars = [
    { id: "a", name: "A", children: ["b"] },
    { id: "b", name: "B", children: ["c"] },
    { id: "c", name: "C", children: ["a"] },
    { id: "d", name: "D", children: ["b"] },
  ];
  const tree = pillarHierarchy(pillars, ["d", "a"], new Set(["c"]));
  expect(tree.map((b) => b.pillar.id)).toEqual(["d", "a"]);
  expect(tree[0].children[0].children[0].pillar.id).toBe("c");
  expect(tree[1].children[0].children[0].pillar.id).toBe("c");
  expect(tree[1].children[0].children[0].children).toEqual([]);
});
