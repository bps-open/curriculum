// Real browser behavior and layout against the built gallery; no HTTP server.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { readFile, mkdir } = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
(async () => {
  const root = path.resolve(__dirname, "../gallery-dist");
  const artifacts = path.resolve(__dirname, "../test-results");
  await mkdir(artifacts, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 1100 },
      hasTouch: true,
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.route("http://ui.test/**", async (route) => {
      const url = new URL(route.request().url());
      const relative =
        url.pathname === "/"
          ? "index.html"
          : decodeURIComponent(url.pathname.slice(1));
      const file = path.resolve(root, relative);
      assert.ok(file.startsWith(root + path.sep));
      const contentType = file.endsWith(".js")
        ? "application/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".woff2")
            ? "font/woff2"
            : "text/html";
      await route.fulfill({
        status: 200,
        contentType,
        body: await readFile(file),
      });
    });
    await page.goto("http://ui.test/gallery.html");
    await page
      .getByRole("heading", { name: "BPS UI komponenskönyvtár" })
      .waitFor();
    await page.getByRole("button", { name: "Próbáld ki", exact: true }).click();
    await page
      .getByRole("alert")
      .getByText("A próbaművelet sikerült.")
      .waitFor();
    await page.keyboard.press("Control+k");
    await page.getByRole("dialog", { name: "Keresés" }).waitFor();
    await page
      .getByRole("textbox", { name: "Keresés", exact: true })
      .fill("Test cél");
    await page.keyboard.press("Enter");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await page.keyboard.press("Meta+k");
    await page.getByRole("dialog", { name: "Keresés" }).waitFor();
    await page.keyboard.press("Escape");
    const trigger = page.getByRole("button", {
      name: "Nyisd meg a párbeszédablakot",
    });
    await trigger.click();
    await page.getByRole("dialog").waitFor();
    await page
      .getByRole("textbox", { name: "Új megjegyzés" })
      .fill("Test megjegyzés");
    const dialogPicker = page.getByRole("combobox", {
      name: "Iskola a párbeszédablakban",
    });
    await dialogPicker.fill("Test");
    await dialogPicker.press("Escape");
    assert.ok(await page.getByRole("dialog").isVisible());
    assert.equal(await dialogPicker.getAttribute("aria-expanded"), "false");
    await dialogPicker.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    // Radix returns focus in a timeout after the dialog is gone, so wait for it.
    await page.waitForFunction(
      (el) => el === document.activeElement,
      await trigger.elementHandle(),
      { timeout: 5000 },
    );
    await page.getByRole("tab", { name: "Fogalmak", exact: true }).click();
    await page
      .getByRole("tabpanel")
      .getByText("Felidézés · tervezés · önreflexió")
      .waitFor();
    const school = page.getByRole("combobox", {
      name: "Kereshető mikroiskola",
      exact: true,
    });
    await school.fill("ormezo");
    await school.press("Enter");
    assert.equal(await school.inputValue(), "Test Őrmező");
    const managers = page.getByRole("combobox", {
      name: "Kijelölt kezelők",
      exact: true,
    });
    await managers.fill("zoltan");
    await managers.press("Enter");
    await managers.press("Escape");
    await page
      .getByRole("button", { name: "Távolítsd el: Test Zoltán" })
      .waitFor();
    const editor = page.getByRole("textbox", {
      name: "Formázott leírás",
      exact: true,
    });
    await editor.fill("Test szerkesztett leírás");
    await editor.press("ControlOrMeta+a");
    const toolbar = page.getByRole("toolbar", {
      name: "Formázott leírás: formázás",
    });
    await toolbar
      .getByRole("button", { name: "Félkövér", exact: true })
      .click();
    await page.waitForFunction(() =>
      document
        .querySelector('[data-testid="rich-text-value"]')
        .textContent.includes("<strong>Test szerkesztett leírás</strong>"),
    );
    await toolbar
      .getByRole("button", { name: "Hivatkozás", exact: true })
      .click();
    await page
      .getByLabel("Hivatkozás címe", { exact: true })
      .fill("javascript:alert(1)");
    await page
      .getByRole("button", { name: "Állítsd be a hivatkozást" })
      .click();
    await page
      .getByText("Érvényes webcímet vagy e-mail-hivatkozást adj meg.")
      .waitFor();
    await page
      .getByLabel("Hivatkozás címe", { exact: true })
      .fill("https://example.com/test");
    await page
      .getByRole("button", { name: "Állítsd be a hivatkozást" })
      .click();
    await editor.locator('a[href="https://example.com/test"]').waitFor();
    const text = page.getByRole("textbox", { name: "Markdown-leírás" });
    const markdown = () => page.getByTestId("markdown-value").textContent();
    await text.locator('[data-entity="tool/test-hangulatmero"]').waitFor();
    assert.equal(await text.locator("[data-broken]").count(), 1);
    const loaded = await markdown();
    // Right of the text: the cursor lands at the end of the line on every platform.
    const second = text.locator("li", { hasText: "második elem" });
    const line = await second.boundingBox();
    await second.click({ position: { x: line.width - 5, y: line.height / 2 } });
    // The editor reads the new selection asynchronously after it gets the focus.
    await page.waitForTimeout(200);
    await page.keyboard.press("Enter");
    await page.keyboard.type("lásd @erzel");
    await page.getByText("Nincs találat.").waitFor();
    for (let i = 0; i < 5; i++) await page.keyboard.press("Backspace");
    await page.keyboard.type("érz");
    const menu = page.getByRole("listbox", { name: "Elem linkelése" });
    await menu.getByRole("option", { name: /Test Érzelmek modul/ }).waitFor();
    await page.screenshot({ path: "test-results/markdown-link-menu.png" });
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await menu.waitFor({ state: "hidden" });
    assert.equal(
      await markdown(),
      loaded.replace(
        "- második elem",
        "- második elem\n- lásd [[strand/test-kapcsolatok#tk-1]]",
      ),
    );
    await page.keyboard.press("Alt+Shift+ArrowUp");
    assert.match(await markdown(), /tk-1\]\]\n- második elem/);
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    await page.keyboard.type("/alc");
    await page.getByRole("listbox", { name: "Blokk beszúrása" }).waitFor();
    await page.screenshot({ path: "test-results/markdown-block-menu.png" });
    await page.keyboard.press("Enter");
    await page.keyboard.type("Új **alcím** ");
    assert.match(await markdown(), /\n\n### Új \*\*alcím\*\*\n\n/);
    await page.keyboard.press("ControlOrMeta+k");
    assert.equal(await page.getByRole("dialog").count(), 0);
    await page
      .getByLabel("Hivatkozás címe", { exact: true })
      .fill("example.com/md");
    await page.keyboard.press("Enter");
    assert.match(
      await markdown(),
      /\[example\.com\/md\]\(https:\/\/example\.com\/md\)/,
    );
    await text.locator('[data-entity="tool/test-hangulatmero"]').hover();
    await page.getByText("Test eszköz az érzések megnevezéséhez.").waitFor();
    await page.screenshot({ path: "test-results/markdown-link-card.png" });
    await page.getByRole("button", { name: "Megnyitás" }).click();
    await page.getByText("Megnyitva: tool/test-hangulatmero").waitFor();
    const focusPicker = page.getByRole("button", {
      name: "Borítókép: fókuszpont beállítása",
    });
    await focusPicker.scrollIntoViewIfNeeded();
    const focusBox = await focusPicker.boundingBox();
    await page.mouse.move(
      focusBox.x + focusBox.width / 2,
      focusBox.y + focusBox.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      focusBox.x + focusBox.width * 0.8,
      focusBox.y + focusBox.height * 0.25,
      { steps: 6 },
    );
    await page.mouse.up();
    assert.equal(
      await page.getByLabel("Vízszintes fókusz (%)").inputValue(),
      "80",
    );
    assert.equal(
      await page.getByLabel("Függőleges fókusz (%)").inputValue(),
      "25",
    );
    assert.equal(
      await page
        .getByRole("img", { name: "Asztali előnézet (16:9): Test tájkép" })
        .evaluate((image) => image.style.objectPosition),
      "80% 25%",
    );
    await page
      .getByRole("group", { name: "Borítókép fókusza" })
      .screenshot({ path: path.join(artifacts, "image-focus-desktop.png") });
    await page.screenshot({
      path: path.join(artifacts, "components-desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 360, height: 900 });
    await focusPicker.scrollIntoViewIfNeeded();
    const mobileFocusBox = await focusPicker.boundingBox();
    await page.touchscreen.tap(
      mobileFocusBox.x + mobileFocusBox.width * 0.25,
      mobileFocusBox.y + mobileFocusBox.height * 0.75,
    );
    assert.equal(
      await page.getByLabel("Vízszintes fókusz (%)").inputValue(),
      "25",
    );
    assert.equal(
      await page.getByLabel("Függőleges fókusz (%)").inputValue(),
      "75",
    );
    await page
      .getByRole("group", { name: "Borítókép fókusza" })
      .screenshot({ path: path.join(artifacts, "image-focus-mobile.png") });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      JSON.stringify(
        await page.evaluate(() =>
          [...document.querySelectorAll("*")]
            .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
            .slice(0, 10)
            .map((e) => ({
              tag: e.tagName,
              class: e.className,
              text: e.textContent.slice(0, 40),
              right: e.getBoundingClientRect().right,
            })),
        ),
      ),
    );
    await trigger.click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    const box = await dialog.boundingBox();
    assert.ok(box.x >= 0 && box.x + box.width <= 361);
    await page.keyboard.press("Escape");
    await page.screenshot({
      path: path.join(artifacts, "components-mobile.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://ui.test/gallery.html?layout=workspace");
    const main = page.getByRole("main");
    const rail = page.getByRole("complementary", { name: "Alkalmazások" });
    const context = page.getByRole("complementary", { name: "Munkanézetek" });
    const mainBox = await main.boundingBox();
    const railBefore = await rail.boundingBox();
    const contextBefore = await context.boundingBox();
    await page.mouse.move(mainBox.x + 100, mainBox.y + 200);
    await page.mouse.wheel(0, 1400);
    await page.waitForFunction(
      () => document.querySelector("main").scrollTop >= 1399,
    );
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    assert.deepEqual(await rail.boundingBox(), railBefore);
    assert.deepEqual(await context.boundingBox(), contextBefore);
    assert.equal(await context.evaluate((el) => el.scrollTop), 0);
    assert.ok(
      await page.getByRole("button", { name: "Próbamentés" }).isVisible(),
    );
    const saveBox = await page
      .getByRole("button", { name: "Próbamentés" })
      .boundingBox();
    assert.ok(saveBox.y >= mainBox.y && saveBox.y < mainBox.y + 100);
    const mainScroll = await main.evaluate((el) => el.scrollTop);
    await page.mouse.move(contextBefore.x + 80, contextBefore.y + 200);
    await page.mouse.wheel(0, 10000);
    await page.waitForFunction(
      () => document.querySelector(".bps-context-sidebar").scrollTop > 0,
    );
    await page.mouse.wheel(0, 1000);
    assert.equal(await main.evaluate((el) => el.scrollTop), mainScroll);
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await main.press("PageDown");
    await page.waitForFunction(
      (previous) => document.querySelector("main").scrollTop > previous,
      mainScroll,
    );
    await page.screenshot({
      path: path.join(artifacts, "workspace-scroll-desktop.png"),
    });
    await page.setViewportSize({ width: 1100, height: 850 });
    const inspector = page.locator(".bps-inspector");
    const panelBox = await inspector.boundingBox();
    assert.ok(panelBox.x >= 0 && panelBox.x + panelBox.width <= 1101);
    await page.getByRole("button", { name: "Panel összecsukása" }).click();
    await inspector.waitFor({ state: "hidden" });
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await page.setViewportSize({ width: 360, height: 900 });
    await page
      .getByRole("button", { name: "Próbamentés" })
      .scrollIntoViewIfNeeded();
    assert.ok(await page.evaluate(() => window.scrollY > 0));
    assert.ok(
      await page.getByRole("button", { name: "Próbamentés" }).isVisible(),
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page.screenshot({
      path: path.join(artifacts, "workspace-scroll-mobile.png"),
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("http://ui.test/gallery.html?layout=admin");
    const table = page.getByRole("region", { name: "Felszólítások" });
    const rowHeight = () =>
      table
        .locator("tbody tr")
        .first()
        .evaluate((row) => row.getBoundingClientRect().height);
    assert.equal(Math.round(await rowHeight()), 36);
    await page.getByRole("switch", { name: "Tömör" }).click();
    assert.equal(Math.round(await rowHeight()), 32);
    const xs = await page
      .getByRole("button", { name: "Új felszólítás" })
      .evaluate((button) => button.getBoundingClientRect().height);
    assert.equal(Math.round(xs), 36);
    await page.getByRole("button", { name: "Határidő módosítása" }).click();
    const actionDialog = page.getByRole("dialog", {
      name: "Határidő módosítása",
    });
    await actionDialog.getByRole("button", { name: "Módosítás" }).click();
    await actionDialog.getByText("Add meg a módosítás okát.").waitFor();
    await actionDialog
      .getByRole("textbox", { name: /Indoklás/ })
      .fill("Részletfizetés");
    await actionDialog.getByRole("button", { name: "Módosítás" }).click();
    await page
      .getByRole("status")
      .getByText(/A határidő módosítva/)
      .waitFor();
    await page.screenshot({
      path: path.join(artifacts, "admin-desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 360, height: 900 });
    await page.getByRole("list", { name: "Felszólítások" }).waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page.screenshot({
      path: path.join(artifacts, "admin-mobile.png"),
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    // The admin form page: 36px fields and buttons, side panel beside the
    // fields only from 1144px of content, sticky save bar, black controls.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://ui.test/gallery.html?layout=form");
    const height = (locator) =>
      locator.evaluate((element) =>
        Math.round(element.getBoundingClientRect().height),
      );
    assert.equal(await height(page.getByRole("textbox", { name: "Név" })), 36);
    // The select's chevron sits as far from the right edge as the text from the left.
    const select = await page
      .getByRole("combobox", { name: "Esemény típusa" })
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          appearance: style.appearance,
          position: style.backgroundPosition,
          paddingLeft: style.paddingLeft,
        };
      });
    assert.deepEqual(select, {
      appearance: "none",
      position: "calc(100% - 12px) 50%",
      paddingLeft: "12px",
    });
    assert.equal(
      await height(page.getByRole("button", { name: "Mentés" })),
      36,
    );
    assert.equal(
      await height(page.getByRole("checkbox", { name: "Aktív" })),
      20,
    );
    assert.equal(
      await page
        .getByRole("checkbox", { name: "Aktív" })
        .evaluate((box) => getComputedStyle(box).backgroundColor),
      "rgb(18, 18, 18)",
    );
    const fieldsBox = await page
      .getByRole("form", { name: "Esemény szerkesztése" })
      .boundingBox();
    const asideBox = await page
      .getByRole("complementary", { name: "Oldalpanel" })
      .boundingBox();
    assert.ok(
      asideBox.x > fieldsBox.x + fieldsBox.width,
      "side panel beside the fields",
    );
    assert.ok(fieldsBox.width <= 768);
    await page.getByRole("button", { name: "Mentés" }).waitFor();
    assert.ok(await page.getByRole("button", { name: "Mentés" }).isDisabled());
    await page.getByRole("textbox", { name: "Név" }).fill("Test fórum");
    await page
      .getByRole("status")
      .getByText("Van mentetlen változás.")
      .waitFor();
    await page
      .getByRole("button", { name: "Naptár megnyitása" })
      .first()
      .click();
    await page.getByRole("button", { name: "2026. november 20." }).click();
    await page.keyboard.press("Escape");
    assert.equal(
      await page.getByRole("textbox", { name: "Kezdés" }).inputValue(),
      "2026. 11. 20. 18:00",
    );
    await page.screenshot({
      path: path.join(artifacts, "form-desktop.png"),
      fullPage: true,
    });
    await page.setViewportSize({ width: 1100, height: 900 });
    const narrowFields = await page
      .getByRole("form", { name: "Esemény szerkesztése" })
      .boundingBox();
    const narrowAside = await page
      .getByRole("complementary", { name: "Oldalpanel" })
      .boundingBox();
    assert.ok(
      narrowAside.y > narrowFields.y + narrowFields.height - 1,
      "side panel below the fields",
    );
    await page.setViewportSize({ width: 375, height: 812 });
    assert.equal(await height(page.getByRole("textbox", { name: "Név" })), 44);
    assert.equal(
      await height(page.getByRole("button", { name: "Mentés" })),
      44,
    );
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    const saveTop = await page
      .getByRole("button", { name: "Mentés" })
      .evaluate((button) => button.getBoundingClientRect().bottom);
    assert.ok(
      saveTop <= 812,
      "the save bar sticks to the bottom of the screen",
    );
    await page.screenshot({
      path: path.join(artifacts, "form-mobile.png"),
      fullPage: true,
    });
    // The component site: every page renders its example, on desktop and phone.
    const fits = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://ui.test/");
    await page.getByRole("heading", { name: "Ügynököknek" }).waitFor();
    await page.screenshot({ path: path.join(artifacts, "site-home.png") });
    const links = await page
      .getByRole("navigation", { name: "Komponensek" })
      .locator('a[href^="#/"]')
      .evaluateAll((all) =>
        all.map((a) => a.getAttribute("href")).filter((href) => href !== "#/"),
      );
    assert.ok(links.length > 40);
    const llms = await readFile(path.join(root, "llms.txt"), "utf8");
    for (const href of links) {
      const id = href.slice(2);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`http://ui.test/${href}`);
      await page.locator(`a[href="./components/${id}.md"]`).waitFor();
      const example = page.getByTestId("example");
      if (await example.count()) {
        assert.ok(await example.locator("> div > *").count(), `${id} example`);
      } else {
        await page.frameLocator("iframe").locator("#root main").first().waitFor();
      }
      await page.setViewportSize({ width: 375, height: 812 });
      assert.ok(await fits(), `${id} fits a phone`);
      assert.ok(llms.includes(`components/${id}.md`));
      const doc = await readFile(path.join(root, `components/${id}.md`), "utf8");
      assert.ok(doc.includes('"@bps/ui/react"') || id === "tokens", id);
      assert.ok(!doc.includes("../../src"), id);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("http://ui.test/#/button");
    await page.getByRole("searchbox", { name: "Komponens keresése" }).fill("csúszka");
    await page.getByRole("link", { name: "Slider", exact: true }).click();
    await page.getByRole("heading", { name: "Slider", level: 1 }).waitFor();
    await page.getByText("src/slider.tsx", { exact: true }).waitFor();
    assert.equal(await page.title(), "Slider · BPS UI");
    await page.screenshot({ path: path.join(artifacts, "site-component.png") });
    assert.deepEqual(errors, []);
    console.log(
      "PASS shared UI browser: component site, actions, dialog focus/Escape, tabs, desktop and mobile layout, admin density, action dialog and admin form page.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
