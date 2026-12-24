import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import { SearchResults } from "./App";
import * as api from "./api";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const catalog: api.Summary[] = [
  { code: "A", name: "Első", subtitle: null, revision: 1, entity_count: 3 },
  { code: "B", name: "Második", subtitle: null, revision: 1, entity_count: 0 },
];

function tree(
  client: QueryClient,
  entries: api.Summary[],
  catalogPending: boolean,
  all = true,
) {
  return (
    <QueryClientProvider client={client}>
      <SearchResults
        code="A"
        editing={false}
        query="x"
        kindFilter=""
        pillar=""
        year=""
        all={all}
        catalog={entries}
        catalogPending={catalogPending}
        create={vi.fn()}
      />
    </QueryClientProvider>
  );
}

function client() {
  return new QueryClient({ defaultOptions: { queries: { retry: false } } });
}

it("searches every curriculum only after the catalog has loaded", async () => {
  const read = vi
    .spyOn(api, "read")
    .mockResolvedValue({ count: 0, page: 1, page_size: 20, results: [] } as any);
  const queryClient = client();
  const { rerender } = render(tree(queryClient, [], true));
  expect(read).not.toHaveBeenCalled();
  expect(screen.getByText("Találatok betöltése…")).toBeInTheDocument();

  rerender(tree(queryClient, catalog, false));
  await waitFor(() => expect(read).toHaveBeenCalledTimes(2));
  expect(read.mock.calls.map(([path]) => path)).toEqual([
    "A/entities/?q=x&kind=&page=1",
    "B/entities/?q=x&kind=&page=1",
  ]);
});

it("searches the selected curriculum while the catalog is loading", async () => {
  const read = vi
    .spyOn(api, "read")
    .mockResolvedValue({ count: 0, page: 1, page_size: 20, results: [] } as any);
  render(tree(client(), [], true, false));
  await waitFor(() =>
    expect(read).toHaveBeenCalledWith("A/entities/?q=x&kind=&page=1", false),
  );
});
