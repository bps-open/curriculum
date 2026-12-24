import {
  act,
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as api from "./api";
import { Publications } from "./Publications";
import { navigate } from "./router";

const path = "/curriculum/editor/BPS-JOLLET/?view=publications";
const key = "eq-module-outlines";
const selection: api.PublicationSelection = {
  pillars: ["eq"],
  years: [1, 2],
  excluded_modules: [],
  blocks: ["intro", "module", "pillar_summary"],
  pillar_sections: { eq: ["preamble"] },
};
const definition: api.PublicationDefinition = {
  title: "EQ-modulvázak",
  automatic: true,
  selection,
};
const options: api.PublicationOptions = {
  pillars: [
    { id: "eq", name: "EQ", sections: [{ key: "preamble", label: "Cél" }] },
  ],
  years: [1, 2],
  modules: [],
  blocks: [
    { key: "intro", label: "Bevezető" },
    { key: "module", label: "Modulvázak" },
    { key: "pillar_summary", label: "Pillér összefoglalója" },
  ],
};
const successful: api.PublicationJob = {
  id: "older",
  version: 1,
  revision: 2,
  state: "succeeded",
  created_at: "2026-12-21T10:00:00Z",
  started_at: "2026-12-21T10:01:00Z",
  finished_at: "2026-12-21T10:02:00Z",
  requested_by: "Teszt Szerkesztő",
  error: "",
  pdf_url: "/curriculum/publications/older/",
};
const queued: api.PublicationJob = {
  ...successful,
  id: "queued",
  version: null,
  revision: 3,
  state: "queued",
  started_at: null,
  finished_at: null,
  pdf_url: null,
};
const makePublication = (): api.Publication => ({
  ...definition,
  key,
  latest_job: successful,
  latest_successful_job: successful,
  history: [successful],
});
function setup(publication: api.Publication, route = path) {
  window.history.replaceState({}, "", route);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  vi.spyOn(api, "publicationOptions").mockResolvedValue(options);
  vi.spyOn(api, "read").mockImplementation(
    async () => ({ revision: 3, data: [{ ...publication }] }) as never,
  );
  render(
    <QueryClientProvider client={client}>
      <Publications code="BPS-JOLLET" />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}
beforeEach(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

it("lists independent publications with deep links and polls the generation history", async () => {
  const publication = makePublication();
  const user = setup(publication);
  expect(
    await screen.findByRole("link", { name: "Szerkesztés" }),
  ).toHaveAttribute("href", `${path}&publication=${key}&tab=edit`);
  expect(screen.getByRole("link", { name: "Napló" })).toHaveAttribute(
    "href",
    `${path}&publication=${key}&tab=jobs`,
  );
  expect(screen.getByRole("link", { name: "PDF" })).toHaveAttribute(
    "href",
    `${successful.pdf_url}?download=1`,
  );
  const generate = vi
    .spyOn(api, "generatePublication")
    .mockImplementation(async () => {
      publication.latest_job = queued;
      publication.history = [queued, successful];
      return queued;
    });
  act(() => navigate(`${path}&publication=${key}&tab=jobs`));
  await user.click(
    await screen.findByRole("button", { name: "PDF generálása" }),
  );
  expect(generate).toHaveBeenCalledWith("BPS-JOLLET", key, 3);
  const history = await screen.findByRole("region", {
    name: "Generálási történet",
  });
  expect(await within(history).findByText("Várakozik")).toBeInTheDocument();
  const old = within(history).getByRole("row", { name: /Elkészült/ });
  expect(within(old).getByRole("link", { name: "Megnyitás" })).toHaveAttribute(
    "href",
    successful.pdf_url,
  );
  expect(within(old).getByRole("link", { name: "Megnyitás" })).toHaveAttribute(
    "target",
    "_blank",
  );
  await user.click(
    within(old).getByRole("button", { name: "PDF-link másolása" }),
  );
  expect(await within(old).findByText("Másolva.")).toBeInTheDocument();
  expect(await navigator.clipboard.readText()).toBe(
    new URL(successful.pdf_url!, window.location.origin).href,
  );
  publication.latest_job = { ...queued, state: "running" };
  publication.history = [publication.latest_job, successful];
  expect(
    await within(history).findByText("Fut", {}, { timeout: 3000 }),
  ).toBeInTheDocument();
});

it("creates a publication and navigates to its editor", async () => {
  const publication = makePublication();
  const user = setup(publication, `${path}&publication=new`);
  const create = vi
    .spyOn(api, "createPublication")
    .mockImplementation(async (_code, config) => {
      Object.assign(publication, config, { key: "new-key" });
      return publication;
    });
  await user.type(await screen.findByLabelText("Kiadvány neve"), "Új kiadvány");
  await user.click(
    screen.getByRole("button", { name: "Létrehozás és szerkesztés" }),
  );
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith(
      "BPS-JOLLET",
      expect.objectContaining({ title: "Új kiadvány" }),
    ),
  );
  await waitFor(() =>
    expect(window.location.search).toContain("publication=new-key"),
  );
});

it("edits selection and Jinja template with live HTML and saves both together", async () => {
  const publication = makePublication();
  const config: api.PublicationTemplateConfig = {
    ...definition,
    revision: 2,
    template: "<p>Régi szöveg</p>",
  };
  vi.spyOn(api, "publicationTemplate").mockResolvedValue(config);
  const preview = vi
    .spyOn(api, "previewPublicationTemplate")
    .mockImplementation(async (_code, _key, template, selected) => ({
      revision: 19,
      html: `<html><body>${template} ${selected?.blocks.join(",")}</body></html>`,
    }));
  const save = vi
    .spyOn(api, "savePublicationTemplate")
    .mockResolvedValue({ ...config, revision: 3 });
  const user = setup(publication, `${path}&publication=${key}&tab=edit`);
  const intro = await screen.findByRole("textbox", {
    name: "Jinja-sablon (HTML)",
  });
  expect(await screen.findByTitle("Kiadvány HTML-előnézete")).toHaveAttribute(
    "srcdoc",
    expect.stringContaining("Régi szöveg"),
  );
  act(() => intro.focus());
  await user.keyboard("{Control>}a{/Control}");
  await user.paste("{{ curr");
  expect(
    within(screen.getByLabelText("Változójavaslatok")).getByRole("button", {
      name: "curriculum_code",
    }),
  ).toBeVisible();
  await user.keyboard("{Tab}");
  expect(intro).toHaveValue("{{ curriculum_code }}");
  await user.click(screen.getByRole("button", { name: "Beszúrás" }));
  expect((intro as HTMLTextAreaElement).value).toContain("break-after: page");
  expect(intro).toHaveFocus();
  await user.keyboard("{Control>}a{/Control}");
  await user.paste("<p>Új bevezető</p>");
  await user.click(screen.getByText("Mi kerüljön a kiadványba?"));
  await user.click(
    screen.getByRole("checkbox", { name: "Pillér összefoglalója" }),
  );
  await waitFor(() =>
    expect(preview).toHaveBeenCalledWith(
      "BPS-JOLLET",
      key,
      "<p>Új bevezető</p>",
      expect.objectContaining({ blocks: ["intro", "module"] }),
      expect.any(AbortSignal),
    ),
  );
  expect(save).not.toHaveBeenCalled();
  await user.click(
    screen.getByRole("button", { name: "Mentés és PDF frissítése" }),
  );
  await waitFor(() =>
    expect(save).toHaveBeenCalledWith(
      "BPS-JOLLET",
      key,
      2,
      "<p>Új bevezető</p>",
      expect.objectContaining({
        selection: expect.objectContaining({ blocks: ["intro", "module"] }),
      }),
    ),
  );
  await waitFor(() => expect(window.location.search).toContain("tab=jobs"));
});

it("sends a chosen immutable version and shows the delivery log", async () => {
  const publication = makePublication();
  const deliveries: api.PublicationDelivery[] = [];
  vi.spyOn(api, "publicationDeliveries").mockImplementation(async () =>
    deliveries.slice(),
  );
  const send = vi
    .spyOn(api, "sendPublicationLink")
    .mockImplementation(async (_code, _key, _job, recipient) => {
      const item: api.PublicationDelivery = {
        id: 1,
        version: 1,
        recipient,
        state: "sent",
        created_at: successful.created_at,
        sent_at: successful.finished_at,
        requested_by: "Teszt",
        error: "",
      };
      deliveries.push(item);
      return item;
    });
  const user = setup(publication, `${path}&publication=${key}&tab=sends`);
  await user.type(
    await screen.findByLabelText("Címzett e-mail"),
    "test@example.org",
  );
  await user.click(screen.getByRole("button", { name: "PDF-link küldése" }));
  expect(send).toHaveBeenCalledWith(
    "BPS-JOLLET",
    key,
    successful.id,
    "test@example.org",
  );
  expect(await screen.findByText("test@example.org")).toBeInTheDocument();
});
