import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AppFrame, Button, Page } from "./index";

describe("Page", () => {
  it("keeps the workspace as the only main even across a route wrapper", () => {
    const original = document.title;
    const page = (
      <Page type="detail">
        <Page.Header title="Example" />
        <Page.Body>Content</Page.Body>
      </Page>
    );
    const { unmount, rerender } = render(page);
    expect(document.title).toBe("Example");
    expect(screen.getByRole("main")).toContainElement(screen.getByText("Content"));
    rerender(
      <AppFrame layout="workspace" tabTitleSuffix="Campus" primaryNavigation={null} mainId="workspace">
        <div>{page}</div>
      </AppFrame>,
    );
    expect(document.querySelectorAll("main")).toHaveLength(1);
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "workspace");
    expect(main).toHaveAttribute("tabindex", "0");
    expect(main).toContainElement(screen.getByText("Content"));
    expect(document.title).toBe("Example · Campus");
    unmount();
    expect(document.title).toBe(original);
  });

  it("draws the header with count, meta and at most two shown actions", async () => {
    const third = vi.fn();
    render(
      <Page type="detail">
        <Page.Header
          kind="Feladat"
          title="Modulzáró dolgozat"
          meta={["Jóllét", false, "12 diák"]}
          primary={<Button>Következő</Button>}
          actions={[
            { label: "Feladat részletei", onSelect: vi.fn() },
            { label: "Szinkronizálás", onSelect: vi.fn() },
            { label: "Exportálás", onSelect: third },
          ]}
        />
        <Page.Body>tartalom</Page.Body>
      </Page>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Modulzáró dolgozat");
    expect(screen.getByText("Jóllét")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Feladat részletei" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Exportálás" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "További műveletek" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Exportálás" }));
    expect(third).toHaveBeenCalled();
    expect(document.title).toBe("Modulzáró dolgozat");
  });

  it("shows the count after the title and the work lists in the toolbar", () => {
    render(
      <Page type="list">
        <Page.Header title="Feladatok" count={2} />
        <Page.Toolbar
          lists={[
            { id: "osszes", label: "Összes", count: 2 },
            { id: "kesz", label: "Kész", count: 0 },
          ]}
          list="osszes"
          onListChange={vi.fn()}
          searchLabel="Keresés a névsorban"
          search=""
          onSearchChange={vi.fn()}
        />
        <Page.Body>lista</Page.Body>
      </Page>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Feladatok 2");
    const selected = screen.getByRole("tab", { selected: true });
    const panel = screen.getByRole("tabpanel", { name: /Összes/ });
    expect(panel).toHaveTextContent("lista");
    expect(selected).toHaveAttribute("aria-controls", panel.id);
    expect(screen.getByRole("tab", { name: /Kész\s*0/ })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Keresés a névsorban" })).toBeInTheDocument();
  });

  it("accepts only its parts, header first, in order", () => {
    const quiet = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(() =>
      render(
        <Page type="list">
          <Page.Body>x</Page.Body>
          <Page.Header title="Késői fejléc" />
        </Page>,
      ),
    ).toThrow(/Header comes first/);
    expect(() =>
      render(
        <Page type="list">
          <Page.Header title="Cím" />
          <h1>Saját fejléc</h1>
        </Page>,
      ),
    ).toThrow(/only Page.Header/);
    expect(() =>
      render(
        <Page type="list">
          <Page.Header title="Cím" />
          <Page.Body>a</Page.Body>
          <Page.Toolbar />
        </Page>,
      ),
    ).toThrow(/order/);
    quiet.mockRestore();
  });
});
