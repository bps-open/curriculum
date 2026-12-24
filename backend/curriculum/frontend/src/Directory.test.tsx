import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { Directory } from "./Directory";
import { NewOutcome } from "./Content";
import * as api from "./api";
import { data, doc } from "./directory-fixture";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it("opens the shared filter dialog and selects a value without interpreting a tag as curriculum content", async () => {
  const user = userEvent.setup();
  const change = vi.fn();
  const select = vi.fn();
  render(
    <Directory
      data={data}
      doc={doc}
      code="TEST"
      view="goal-directory"
      search="?dp=learning"
      editing={false}
      change={change}
      select={select}
      open={vi.fn()}
      create={vi.fn()}
    />,
  );
  await user.click(
    screen.getByRole("button", { name: /^Visszajelzésből tanul/ }),
  );
  expect(select).toHaveBeenCalledWith(data.nodes[0]);
  await user.click(screen.getByRole("button", { name: "+ Szűrő" }));
  expect(
    screen.getByRole("dialog", { name: "Szűrő hozzáadása" }),
  ).toBeInTheDocument();
  await user.click(
    screen.getByRole("button", { name: /^Szakasz$/ }),
  );
  await user.type(
    screen.getByRole("searchbox", { name: "Érték keresése" }),
    "Kesobbi",
  );
  await user.click(
    screen.getByRole("button", { name: "Későbbi szakasz (9–10. évfolyam)" }),
  );
  expect(change).toHaveBeenCalledWith(
    expect.objectContaining({ ds: "later", stage: "", dpage: "" }),
  );
  await user.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "+ Szűrő" })).toHaveFocus();
});
it("requires an explicit depth when creating an outcome for a selected stage", async () => {
  const user = userEvent.setup();
  const save = vi
    .spyOn(api, "write")
    .mockResolvedValue({
      revision: 2,
      data: { code: "TEST", reference: "strand/learning#new" },
    });
  const done = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <NewOutcome
        code="TEST"
        owner="strand/learning"
        pillars={data.pillars}
        choices={[
          {
            reference: "strand/learning",
            id: "learning",
            name: "Tanulás",
            type: "strand",
          },
        ]}
        revision={1}
        year=""
        stageYears={[9, 10]}
        stageName="Későbbi szakasz"
        done={done}
      />
    </QueryClientProvider>,
  );
  await user.type(
    screen.getByRole("textbox", { name: "Tanulási eredmény" }),
    "Önálló tanulási célt választ.",
  );
  expect(
    screen.getByRole("button", { name: "Eredmény mentése" }),
  ).toBeDisabled();
  await user.selectOptions(
    screen.getByRole("combobox", {
      name: "Tanulási mélység a kiválasztott szakaszban",
    }),
    "apply",
  );
  await user.click(screen.getByRole("button", { name: "Eredmény mentése" }));
  expect(save).toHaveBeenCalledWith(
    "TEST/outcomes/",
    "POST",
    1,
    expect.objectContaining({ year_groups: [9, 10], depth: "apply" }),
  );
  expect(done).toHaveBeenCalledWith("strand/learning#new");
});
