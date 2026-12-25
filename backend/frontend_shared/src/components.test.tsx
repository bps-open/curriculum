import { createRef, useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import {
  Alert,
  CommandSearch,
  useCommandNavigation,
  Button,
  Field,
  FieldMessage,
  Input,
  Select,
  Textarea,
  NavigationItem,
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  AppFrame,
  PrimaryNavigation,
  ContextSidebar,
  InspectorPanel,
  Progress,
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
  TableCaption,
} from "./index";

describe("shared BPS component behavior", () => {
  it("announces urgent errors and lets a caller opt into a live message", () => {
    render(
      <>
        <Alert variant="warning">Deadline approaching</Alert>
        <Alert variant="info">Read the guide</Alert>
        <Alert variant="destructive">Save failed</Alert>
        <Alert variant="success" role="status">Saved</Alert>
      </>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Save failed");
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
    expect(screen.getByText("Deadline approaching")).toHaveClass("bg-warning-muted");
  });

  it("keeps slotted links, refs and variant overrides intact", async () => {
    const clicked = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    render(
      <>
        <Button asChild variant="outline">
          <a href="#details" onClick={clicked}>
            Részletek
          </a>
        </Button>
        <Button ref={ref} disabled>
          Mentés
        </Button>
      </>,
    );
    await userEvent.click(screen.getByRole("link", { name: "Részletek" }));
    expect(clicked).toHaveBeenCalledOnce();
    expect(ref.current).toBe(screen.getByRole("button"));
    expect(ref.current).toBeDisabled();
    expect(screen.getByRole("link")).toHaveClass("bg-background");
    expect(screen.getByRole("link")).not.toHaveClass("bg-primary");
  });
  it("preserves native form behavior, labels and validation descriptions", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Field>
          Név
          <Input
            aria-invalid
            aria-describedby="name-error"
            defaultValue="Test"
          />
        </Field>
        <FieldMessage id="name-error" error>
          Hosszabb nevet adj meg.
        </FieldMessage>
        <Field>
          Évfolyam
          <Select defaultValue="9">
            <option value="9">Kilencedik</option>
            <option value="10">Tizedik</option>
          </Select>
        </Field>
        <Field>
          Leírás
          <Textarea />
        </Field>
      </>,
    );
    await user.type(screen.getByRole("textbox", { name: "Név" }), " cél");
    await user.selectOptions(screen.getByRole("combobox"), "10");
    await user.type(
      screen.getByRole("textbox", { name: "Leírás" }),
      "Test leírás",
    );
    expect(screen.getByLabelText("Név")).toHaveValue("Test cél");
    expect(screen.getByLabelText("Név")).toHaveAccessibleDescription(
      "Hosszabb nevet adj meg.",
    );
    expect(screen.getByRole("combobox")).toHaveValue("10");
  });
  it("marks current navigation and never accidentally submits its surrounding form", async () => {
    const submit = vi.fn((e) => e.preventDefault());
    render(
      <form onSubmit={submit}>
        <NavigationItem active>Térkép</NavigationItem>
        <NavigationItem asChild active>
          <a href="#goals">Célok</a>
        </NavigationItem>
      </form>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Térkép" }));
    expect(submit).not.toHaveBeenCalled();
    expect(screen.getByRole("link")).toHaveAttribute("aria-current", "page");
  });
  it("moves tab selection by keyboard", async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="outcomes">
        <TabsList aria-label="Munkanézet">
          <TabsTrigger value="outcomes">Célok</TabsTrigger>
          <TabsTrigger value="concepts">Fogalmak</TabsTrigger>
        </TabsList>
        <TabsContent value="outcomes">Tanulási eredmények</TabsContent>
        <TabsContent value="concepts">Fogalmi háló</TabsContent>
      </Tabs>,
    );
    await user.tab();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Fogalmak" })).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Fogalmi háló");
  });
  it("closes the accessible dialog with Escape and returns focus", async () => {
    const user = userEvent.setup();
    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>Kapcsolat felvétele</Button>
        </SheetTrigger>
        <SheetContent>
          <SheetTitle>Új kapcsolat</SheetTitle>
          <SheetDescription>Válaszd ki a célt.</SheetDescription>
          <Field>
            Cél
            <Input />
          </Field>
        </SheetContent>
      </Sheet>,
    );
    const trigger = screen.getByRole("button", { name: "Kapcsolat felvétele" });
    await user.click(trigger);
    expect(
      screen.getByRole("dialog", { name: "Új kapcsolat" }),
    ).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it("preserves unsaved input when the workspace inspector collapses", async () => {
    function Workspace() {
      const [open, setOpen] = useState(true);
      return (
        <AppFrame
          layout="workspace"
          primaryNavigation={
            <PrimaryNavigation layout="workspace">Főmenü</PrimaryNavigation>
          }
          context={
            <ContextSidebar layout="workspace">Környezet</ContextSidebar>
          }
          inspector={
            open && (
              <InspectorPanel
                title="Kapcsolatok"
                onClose={() => setOpen(false)}
              >
                Fogalmak
              </InspectorPanel>
            )
          }
        >
          <Field>
            Új eredmény
            <Input />
          </Field>
        </AppFrame>
      );
    }
    render(<Workspace />);
    await userEvent.type(
      screen.getByLabelText("Új eredmény"),
      "Test megtartott szöveg",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Panel összecsukása" }),
    );
    expect(screen.queryByText("Fogalmak")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Új eredmény")).toHaveValue(
      "Test megtartott szöveg",
    );
  });
  it("exposes table headers, caption and scaled progress", () => {
    render(
      <>
        <Table>
          <TableCaption>Test terv</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Megnevezés</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>Test tétel</TableCell>
            </TableRow>
          </TableBody>
        </Table>
        <Progress value={3} max={6} aria-label="Lefedettség" />
      </>,
    );
    expect(screen.getByRole("table")).toHaveAccessibleName("Test terv");
    expect(screen.getByRole("columnheader")).toHaveAttribute("scope", "col");
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
    expect(screen.getByRole("progressbar").firstElementChild).toHaveClass("bg-success");
    expect(screen.getByRole("progressbar").firstElementChild).toHaveStyle({
      transform: "translateX(-50%)",
    });
  });
});

function Commands() {
  const { results, activeIndex, onKeyDown } = useCommandNavigation(2);
  return (
    <div ref={results}>
      <Input aria-label="Parancs" autoFocus onKeyDown={onKeyDown} />
      {["Célok", "Fogalmak"].map((label, index) => (
        <a key={label} href={"#" + label} data-active={activeIndex === index}>
          {label}
        </a>
      ))}
    </div>
  );
}
it("shares Cmd/Ctrl-K, arrow navigation, selection, Escape and trigger focus", async () => {
  const user = userEvent.setup();
  render(
    <CommandSearch>
      {(close) => (
        <div onClick={close}>
          <Commands />
        </div>
      )}
    </CommandSearch>,
  );
  const trigger = screen.getByRole("button", { name: "Keresés" });
  await user.keyboard("{Control>}k{/Control}");
  expect(screen.getByLabelText("Parancs")).toHaveFocus();
  await user.keyboard("{ArrowDown}");
  expect(screen.getByRole("link", { name: "Fogalmak" })).toHaveAttribute(
    "data-active",
    "true",
  );
  await user.keyboard("{Enter}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  await user.keyboard("{Meta>}k{/Meta}");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  await user.keyboard("{Escape}");
  expect(trigger).toHaveFocus();
});
