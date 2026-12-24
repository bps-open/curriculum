import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NavigationTree, type TreeNode } from "./navigation-tree";

const nodes: TreeNode[] = [
  {
    id: "eq",
    label: "Pillér",
    href: "/eq",
    children: [
      {
        id: "en",
        label: "Terület",
        href: "/en",
        count: 3,
        children: [{ id: "uj", label: "", href: "/uj" }],
      },
    ],
  },
];

describe("NavigationTree", () => {
  it("opens the current node's ancestors, folds a branch and names empty rows", async () => {
    const onSelect = vi.fn((_: TreeNode, e: { preventDefault(): void }) =>
      e.preventDefault(),
    );
    render(<NavigationTree nodes={nodes} current="uj" onSelect={onSelect} />);
    const empty = screen.getByRole("link", { name: "Névtelen elem" });
    expect(empty).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /Terület/ })).toHaveTextContent(
      "3",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Becsukás: Pillér" }),
    );
    expect(screen.queryByRole("link", { name: /Terület/ })).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Kinyitás: Pillér" }),
    );
    await userEvent.click(screen.getByRole("link", { name: /Terület/ }));
    expect(onSelect.mock.calls[0][0].id).toBe("en");
  });
});
