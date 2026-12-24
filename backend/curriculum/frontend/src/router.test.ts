import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { installLinkHandling } from "./router";

let handled: boolean | null = null;

function addLink(href: string) {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.dataset.testLink = "1";
  document.body.append(anchor);
  return anchor;
}

function click(anchor: HTMLAnchorElement, init: MouseEventInit = {}) {
  handled = null;
  anchor.dispatchEvent(
    new MouseEvent("click", { bubbles: true, cancelable: true, ...init }),
  );
  return handled;
}

beforeAll(() => {
  const app = document.createElement("div");
  app.id = "curriculum-app";
  app.dataset.mode = "editor";
  document.body.append(app);
  installLinkHandling();
  // Registered after the link handler: records its decision and stops jsdom
  // from attempting the real navigation for links we deliberately leave alone.
  document.addEventListener("click", (event) => {
    handled = event.defaultPrevented;
    event.preventDefault();
  });
});

afterEach(() => {
  document.querySelectorAll("[data-test-link]").forEach((node) => node.remove());
  window.history.replaceState({}, "", "/curriculum/editor/BPS-JOLLET/");
});

describe("curriculum link handling", () => {
  it("opens a same-mode curriculum link without a full page load", () => {
    expect(
      click(addLink("/curriculum/editor/BPS-JOLLET/concept/strategy/")),
    ).toBe(true);
    expect(window.location.pathname).toBe(
      "/curriculum/editor/BPS-JOLLET/concept/strategy/",
    );
  });

  it("keeps the public browser switch as a full page load", () => {
    expect(click(addLink("/curriculum/browse/BPS-JOLLET/"))).toBe(false);
    expect(window.location.pathname).toBe("/curriculum/editor/BPS-JOLLET/");
  });

  it("leaves same-page fragment links to the browser", () => {
    expect(click(addLink("#workspace"))).toBe(false);
    expect(click(addLink("/curriculum/editor/BPS-JOLLET/#workspace"))).toBe(
      false,
    );
    expect(window.location.pathname).toBe("/curriculum/editor/BPS-JOLLET/");
  });

  it("keeps a fragment link to another curriculum client-side", () => {
    expect(
      click(addLink("/curriculum/editor/BPS-JOLLET/stage/09-10/#s-9")),
    ).toBe(true);
    expect(window.location.pathname).toBe(
      "/curriculum/editor/BPS-JOLLET/stage/09-10/",
    );
  });

  it("respects modifier clicks and external links", () => {
    expect(
      click(addLink("/curriculum/editor/BPS-JOLLET/pillars/"), {
        ctrlKey: true,
      }),
    ).toBe(false);
    expect(click(addLink("https://example.org/curriculum/editor/"))).toBe(false);
    expect(window.location.pathname).toBe("/curriculum/editor/BPS-JOLLET/");
  });
});
