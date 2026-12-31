// The built Storybook as visitors get it, under /curriculum/ui/: every page renders,
// every link leads somewhere, old addresses work, and pages fit a phone.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { existsSync, mkdirSync, readFileSync, readdirSync, statSync } = require("node:fs");
const { createServer } = require("node:http");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "../storybook-dist");
const artifacts = path.resolve(__dirname, "../test-results");
const base = "/curriculum/ui/";
const published = "https://bps-open.github.io" + base;
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8" };
const read = (file) => readFileSync(path.join(root, file), "utf8");
const { entries } = JSON.parse(read("index.json"));

/** A link of the site: a Storybook page or story, or a file. */
function assertLink(href, from) {
  const url = new URL(href, published);
  // The published source is this repository.
  const [, source] = url.href.match(/^https:\/\/github\.com\/bps-open\/curriculum\/tree\/main\/(.+)$/) ?? [];
  if (source) assert.ok(existsSync(path.resolve(__dirname, "../../..", source)), `${from}: no such source: ${source}`);
  if (!url.href.startsWith(published)) return;
  const page = url.searchParams.get("path");
  if (page) {
    const [, type, id] = page.match(/^\/(docs|story)\/(.+)$/) ?? [];
    assert.ok(entries[id], `${from}: no such page: ${page}`);
    assert.equal(entries[id].type, type, `${from}: ${page}`);
    return;
  }
  const file = decodeURIComponent(url.pathname.slice(base.length)) || "index.html";
  assert.ok(existsSync(path.join(root, file)), `${from}: no such file: ${file}`);
}

function checkMarkdown() {
  const index = read("llms.txt");
  const files = readdirSync(root, { recursive: true }).filter((file) => file.endsWith(".md"));
  for (const file of ["llms.txt", ...files]) {
    // The code of the examples has its own, invented links.
    const text = read(file).replaceAll(/```[\s\S]*?```/g, "");
    for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) assertLink(href, file);
    for (const [href] of text.matchAll(/(?<!\()https:\/\/(?:bps-open\.github\.io|github\.com)\/[^\s)]+/g)) assertLink(href, file);
  }
  // An agent finds every page from the index; the files of moved pages only point on.
  const unlisted = files.filter((file) => !index.includes(`${published}${file})`));
  for (const file of unlisted) assert.match(read(file), /^Ez az oldal átkerült ide:/, `${file} is not in llms.txt`);
}

const server = createServer((request, response) => {
  const pathname = decodeURIComponent(new URL(request.url, "http://x").pathname);
  let file = path.join(root, pathname.startsWith(base) ? pathname.slice(base.length) : "../missing");
  if (existsSync(file) && statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!file.startsWith(root) || !existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { "Content-Type": types[path.extname(file)] ?? "application/octet-stream" });
  response.end(readFileSync(file));
});

(async () => {
  checkMarkdown();
  mkdirSync(artifacts, { recursive: true });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const site = `http://127.0.0.1:${server.address().port}${base}`;
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const watch = (page) => {
    page.on("pageerror", (error) => errors.push(`${page.url()}: ${error.message}`));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(`${page.url()}: ${message.text()}`);
    });
    page.on("response", (response) => {
      if (response.url().startsWith(site) && response.status() >= 400) errors.push(response.url());
    });
    return page;
  };
  try {
    // A few pages at a time: each worker takes the next entry.
    const queue = Object.values(entries);
    const work = async () => {
      const page = watch(await browser.newPage({ viewport: { width: 1280, height: 900 } }));
      for (let entry = queue.shift(); entry; entry = queue.shift()) {
        const { id, type } = entry;
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`${site}iframe.html?${new URLSearchParams({ id, viewMode: type })}`);
        await page.locator("body.sb-show-main").waitFor({ state: "attached" });
        if (type !== "docs") {
          await page.locator("#storybook-root > *").first().waitFor({ state: "attached" });
          continue;
        }
        await page.locator("#storybook-docs h1").first().waitFor();
        const links = await page
          .locator("#storybook-docs a[href]")
          .evaluateAll((all) =>
            all
              // Not the links inside the live examples: those are invented.
              .filter((link) => !link.closest(".docs-story, [data-live]"))
              .map((link) => link.getAttribute("href")),
          );
        for (const href of links) if (!href.startsWith("#")) assertLink(href, id);
        await page.setViewportSize({ width: 375, height: 812 });
        const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        assert.ok(wider <= 1, `${id} is ${wider}px wider than a phone`);
      }
      await page.close();
    };
    await Promise.all(Array.from({ length: 6 }, work));

    const page = watch(await browser.newPage({ viewport: { width: 1440, height: 900 } }));
    const preview = page.frameLocator("#storybook-preview-iframe");
    await page.goto(site);
    await preview.getByRole("heading", { name: "BPS UI", level: 1 }).waitFor();
    await page.screenshot({ path: path.join(artifacts, "storybook-home.png") });
    // An address from before Storybook, and one of a page that has been split up since.
    for (const [hash, title] of [["button", "Button"], ["admin-layout", "Részletoldal"], ["tokens", "Színek"]]) {
      await page.goto("about:blank");
      await page.goto(`${site}#/${hash}`);
      await preview.getByRole("heading", { name: title, level: 1, exact: true }).waitFor();
    }
    // Stories that moved to another page.
    await page.goto(`${site}?path=/story/teljes-oldalak-oldalminták--workspace`);
    await page.waitForURL(/editor-workspace--scrolling/);
    await page.goto(`${site}iframe.html?id=teljes-oldalak-oldalminták--form&viewMode=story`);
    await page.waitForURL(/many-fields/);
    // A link in a page's text opens that page in the whole window.
    await page.goto(`${site}?path=/docs/űrlap-searchselect--docs`);
    await preview.getByRole("link", { name: "RadioGroup" }).first().click();
    await preview.getByRole("heading", { name: "RadioGroup", level: 1 }).waitFor();
    await page.screenshot({ path: path.join(artifacts, "storybook-component.png") });
    assert.deepEqual(errors, []);
    console.log(`PASS Storybook: ${Object.keys(entries).length} pages and stories, links, Markdown files and old addresses.`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
  server.close();
});
