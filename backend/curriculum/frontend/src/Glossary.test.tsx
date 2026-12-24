import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { Glossary } from "./Glossary";
afterEach(cleanup);

describe("schema terminology", () => {
  it("finds Hungarian terms without accents and keeps English identifiers visible", async () => {
    const user = userEvent.setup();
    render(<Glossary />);
    await user.type(
      screen.getByRole("searchbox", { name: "Magyar vagy angol kifejezés" }),
      "szukseges elofeltetel",
    );
    expect(
      screen.getByText("Szükséges előfeltétel", { exact: true }),
    ).toBeInTheDocument();
    expect(screen.getByText("requires", { exact: true })).toBeInTheDocument();
    await user.clear(
      screen.getByRole("searchbox", { name: "Magyar vagy angol kifejezés" }),
    );
    await user.type(
      screen.getByRole("searchbox", { name: "Magyar vagy angol kifejezés" }),
      "Required prerequisite",
    );
    expect(screen.getByRole("status")).toHaveTextContent("1 fogalom");
  });
  it("distinguishes the prerequisite direction and historical terminology", () => {
    render(<Glossary />);
    expect(
      screen.getByText(/A → B azt jelenti: A megtanulásához B kell/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ugyanannak a BPS-fogalomnak eltérő reprezentációi/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/A típus létezése nem jelenti/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "A tanulási szerkezet áttekintése" }),
    ).toBeInTheDocument();
  });
});
