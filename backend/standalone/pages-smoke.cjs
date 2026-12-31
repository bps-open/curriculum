// Run the actual GitHub Pages artifact without a Django/API server.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { chromium } = require("../curriculum/frontend/node_modules/playwright");

const root = path.resolve(process.argv[2]);
const contentTypes = {
  ".html": "text/html; charset=utf-8", ".json": "application/json",
  ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml",
  ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg",
};

const server = http.createServer((request, response) => {
  const pathname = new URL(request.url, "http://localhost").pathname;
  if (!pathname.startsWith("/curriculum/")) {
    response.writeHead(404).end();
    return;
  }
  let file = path.resolve(root, decodeURIComponent(pathname.slice("/curriculum/".length)));
  if (file !== root && !file.startsWith(root + path.sep)) {
    response.writeHead(404).end();
    return;
  }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file)) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { "Content-Type": contentTypes[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(response);
});

(async () => {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (response) => {
      if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.url());
    });
    await page.goto(`${origin}/curriculum/`);
    await page.locator("#top h1").waitFor();
    await page.locator("#map button").first().click();
    await page.locator('#map button[aria-pressed="true"]').waitFor();
    // The sign-up button stays hidden until it has a real Google Forms address.
    const signUp = page.locator("#jelentkezem");
    assert.equal(await signUp.count(), 1);
    if (await signUp.isVisible()) {
      assert.match(await signUp.getAttribute("href"), /^https:\/\/(docs\.google\.com\/forms\/|forms\.gle\/)/);
    }
    const screenshots = await page.locator("#szerkeszto img").all();
    assert.equal(screenshots.length, 2);
    for (const image of screenshots) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((img) => img.decode());
    }
    await page.getByRole("navigation").getByText("Fejlesztőknek").click();
    await page.locator("#dev h1").waitFor();
    await page.locator("#dev a[href='#top']").click();
    await page.getByRole("link", { name: "Mintatanterv", exact: true }).click();
    await page.locator(".public-header").waitFor();
    await page.getByRole("link", { name: /Tanuljunk tanulni/ }).first().click();
    await page.getByRole("heading", { name: /Tanuljunk tanulni/ }).waitFor();
    await page.goto(`${origin}/curriculum/browse/DEMO-LEARNING/unit/learning-journal/`);
    await page.locator(".public-curriculum").waitFor();
    await page.getByRole("heading", { name: "Tanulási napló" }).waitFor();
    await page.locator("#public-search").fill("visszajelzes");
    await page.locator("#public-search").press("Enter");
    await page.getByRole("heading", { name: "Keresési találatok" }).waitFor();
    await page.getByRole("heading", { name: "Visszajelzés", exact: true }).waitFor();
    await page.goto(`${origin}/curriculum/ui/#/button`);
    const storybook = page.frameLocator("#storybook-preview-iframe");
    await storybook.getByRole("heading", { name: "Button", level: 1 }).waitFor();
    await storybook.getByRole("button", { name: "Mentés" }).first().waitFor();
    assert.equal((await page.request.get(`${origin}/curriculum/ui/llms.txt`)).status(), 200);
    assert.deepEqual(errors, []);
    console.log("Project homepage, static curriculum catalog, article, search and UI component site work without Django.");
  } finally {
    await browser.close();
  }
})().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
