// Real browser behavior and layout against the built gallery; no HTTP server.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const { readFile, mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");
const assert = require("node:assert/strict");
(async () => {
  const roots = {
    "ui.test": path.resolve(__dirname, "../gallery-dist"),
    "storybook.test": path.resolve(__dirname, "../storybook-dist"),
  };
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
    await page.route(/^http:\/\/(ui|storybook)\.test\//, async (route) => {
      const url = new URL(route.request().url());
      const root = roots[url.hostname];
      const relative =
        url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname.slice(1));
      const file = path.resolve(root, relative);
      assert.ok(file.startsWith(root + path.sep));
      const contentType = file.endsWith(".js")
        ? "application/javascript"
        : file.endsWith(".css")
          ? "text/css"
          : file.endsWith(".woff2")
            ? "font/woff2"
            : file.endsWith(".json")
              ? "application/json"
              : file.endsWith(".svg")
                ? "image/svg+xml"
                : "text/html";
      await route.fulfill({
        status: 200,
        contentType,
        body: await readFile(file),
      });
    });
    async function audit(target = page) {
      await target.locator("main").first().waitFor();
      await target.evaluate(() => document.fonts.ready);
      if (!(await target.evaluate(() => Boolean(window.axe)))) {
        await target.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
      }
      const violations = await target.evaluate(async () => {
        const result = await window.axe.run();
        return result.violations.flatMap(({ id, nodes }) =>
          nodes.map(({ impact, target, failureSummary }) => ({
            id,
            impact,
            target,
            failureSummary,
          })),
        );
      });
      return violations.map((item) => ({ page: target.url(), ...item }));
    }
    const serious = ({ impact }) => impact === "serious" || impact === "critical";
    const findings = [];
    await page.goto("http://ui.test/gallery.html");
    await page.locator("main").waitFor();
    await checkControlContrast(page);
    const pages = await page
      .locator('a[href^="?layout="]')
      .evaluateAll((links) => links.map((link) => link.href));
    assert.deepEqual(pages.map((url) => new URL(url).searchParams.get("layout")).sort(), [
      "admin",
      "form",
      "labels",
      "workspace",
    ]);
    for (const url of [page.url(), ...pages]) {
      for (const language of ["hu", "en"]) {
        const target = new URL(url);
        target.searchParams.set("lang", language);
        await page.goto(target.href);
        await page.locator("main").waitFor();
        assert.equal(await page.getByRole("main").count(), 1);
        if (["labels", "workspace"].includes(target.searchParams.get("layout"))) {
          await page.locator("main [data-page-type], main[data-page-type]").waitFor();
          assert.equal(await page.locator("main h1").count(), 1);
          if (target.searchParams.get("layout") === "labels") {
            await page.locator("main").getByRole("slider").waitFor();
          } else {
            await page.locator("main").getByText("Tartalmi sor 60", { exact: true }).waitFor();
          }
        }
        await page.locator(`html[lang="${language}"]`).waitFor({ state: "attached" });
        findings.push(...(await audit()));
        if (target.searchParams.get("layout") === "labels") {
          const calendar = language === "hu" ? "Naptár megnyitása" : "Open calendar";
          await page.getByRole("button", { name: calendar }).last().click();
          await page.getByRole("dialog").waitFor();
          findings.push(...(await audit()));
        }
      }
    }
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("http://ui.test/gallery.html?example=today");
    const state = page.getByRole("combobox", { name: "Állapot", exact: true });
    const next = page.getByRole("button", { name: "Következő állapot" });
    for (const [index, label] of ["Teendő", "Piszkozat", "Beadva", "Javítandó", "Kész"].entries()) {
      if (index) await next.click();
      await page.locator("main").getByText(label, { exact: true }).waitFor();
      assert.equal(await state.inputValue(), label);
      assert.equal(await page.getByRole("progressbar").getAttribute("aria-valuenow"), index === 4 ? "2" : "1");
      findings.push(...(await audit()));
    }
    await page.getByRole("button", { name: "Előző állapot" }).click();
    await page.getByRole("button", { name: "Javítom" }).press("Enter");
    await page.getByRole("dialog").getByText("A beadásod").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await state.selectOption({ label: "Hiba" });
    await page.getByRole("button", { name: "Újrapróbálom" }).click();
    assert.equal(await state.inputValue(), "Teendő");
    await state.selectOption({ label: "Hosszú cím" });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1440, height: 1100 });

    // Prove that an unnamed button really fails the same gate used for the gallery.
    await page.setContent('<main><button id="unnamed"></button></main>');
    assert.ok((await audit()).some((item) => serious(item) && item.id === "button-name"));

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
    await checkLabels(page, artifacts);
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
    await checkDensityExamples(page);
    await checkIconAlignment(page);
    await checkListEditor(page);
    await checkDraftAndPublish(page, artifacts);

    // Every component example, in Hungarian on desktop and in English on a phone.
    const fits = () =>
      page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    const storybook = roots["storybook.test"];
    const llms = await readFile(path.join(storybook, "llms.txt"), "utf8");
    const ids = [...llms.matchAll(/components\/([\w-]+)\.md/g)].map((match) => match[1]);
    assert.ok(ids.length > 40);
    const content = page.locator("#root");
    for (const id of ids) {
      for (const language of ["hu", "en"]) {
        await page.setViewportSize(
          language === "hu" ? { width: 1440, height: 900 } : { width: 360, height: 800 },
        );
        await page.goto(example(id, `&lang=${language}`));
        await page.locator(`html[lang="${language}"] #root main`).first().waitFor();
        if (language === "en") {
          const copy = await content.evaluate((root) => [
            root.innerText,
            ...Array.from(root.querySelectorAll("input,textarea"), (field) => field.value),
            ...Array.from(root.querySelectorAll("[aria-label],[placeholder],[title],[alt]"), (el) =>
              ["aria-label", "placeholder", "title", "alt"].map((key) => el.getAttribute(key)).join(" "),
            ),
          ].join(" "));
          assert.doesNotMatch(copy, /[áéíóöőúüű]/i, id);
        }
        if (id === "today" && language === "en") {
          await content.getByText("1 of 3 complete", { exact: true }).waitFor();
        }
        if (id === "read-only-field") {
          const copy = content.getByRole("button");
          await checkCentered(copy.locator("svg"), copy.locator(".."));
        }
        if (id === "alert") {
          for (const icon of await content.locator("svg").all()) {
            await checkCentered(icon, icon.locator("..").locator("> div").first());
          }
        }
        if (id === "file-list-field") {
          const centered = await content.locator('input[type="file"]').evaluate((input) =>
            parseFloat(getComputedStyle(input, "::file-selector-button").height) === input.clientHeight,
          );
          assert.ok(centered, `file picker fills the field height in ${language}`);
        }
        if (id === "skeleton") {
          await page.emulateMedia({ reducedMotion: "reduce" });
          const placeholder = content.locator(".animate-pulse").first();
          assert.equal(await placeholder.evaluate((el) => getComputedStyle(el).animationName), "none");
          await page.emulateMedia({ reducedMotion: "no-preference" });
        }
        if (id === "alert" || id === "progress" || id === "today") {
          await page.screenshot({ path: path.join(artifacts, `${id}-${language}.png`) });
        }
        findings.push(...(await audit()));
        if (id === "app-frame") {
          assert.equal(await page.getByRole("main").count(), 1);
          await page.waitForFunction(() => document.title.endsWith("Campus"));
        }
        await page.setViewportSize({ width: 375, height: 812 });
        assert.ok(await fits(), `${id} fits a phone in ${language}`);
      }
      const doc = await readFile(path.join(storybook, `components/${id}.md`), "utf8");
      assert.ok(doc.includes('"@bps/ui/react"') || id === "tokens", id);
      assert.ok(!doc.includes("../../src"), id);
    }
    await writeFile(path.join(artifacts, "axe.json"), JSON.stringify(findings, null, 2));
    const blocking = findings.filter(serious);
    assert.deepEqual(blocking, [], "Serious accessibility issues: " + JSON.stringify(blocking));

    await checkStorybook(page, storybook, artifacts, ids);
    assert.deepEqual(errors, []);
    console.log(
      "PASS shared UI browser: Storybook, component examples, axe, bilingual forms, navigation, reduced motion, actions, dialog focus/Escape, tabs, desktop and mobile layout, admin density, action dialog and admin form page.",
    );
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

const example = (id, query = "") => `http://ui.test/gallery.html?example=${id}${query}`;

/** The public site: every page renders, the shared addresses work. */
async function checkStorybook(page, root, artifacts, ids) {
  const { entries } = JSON.parse(await readFile(path.join(root, "index.json"), "utf8"));
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const { id, type } of Object.values(entries)) {
    const query = new URLSearchParams({ id, viewMode: type });
    await page.goto(`http://storybook.test/iframe.html?${query}`);
    await page.locator("body.sb-show-main").waitFor({ state: "attached" });
    const content = page.locator(type === "docs" ? "#storybook-docs h1" : "#storybook-root > *");
    await content.first().waitFor({ state: "attached" });
  }
  for (const id of ids) {
    const doc = await readFile(path.join(root, `components/${id}.md`), "utf8");
    const link = new URL(doc.match(/Élő példa: (\S+)/)[1]);
    const docsId = link.searchParams.get("path").replace("/docs/", "");
    assert.ok(entries[docsId], `${id} links to an existing page`);
  }
  await page.goto("http://storybook.test/");
  const preview = page.frameLocator("#storybook-preview-iframe");
  await preview.getByRole("heading", { name: "BPS UI", level: 1 }).waitFor();
  await page.screenshot({ path: path.join(artifacts, "storybook-home.png") });
  // An address from before Storybook.
  await page.goto("http://storybook.test/index.html#/button");
  await preview.getByRole("heading", { name: "Button", level: 1 }).waitFor();
  await page.screenshot({ path: path.join(artifacts, "storybook-component.png") });
}

async function checkDraftAndPublish(page, artifacts) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("http://ui.test/gallery.html?example=draft-and-publish&density=admin");
  const bar = page.getByRole("banner");
  const saved = bar.getByRole("status");
  const waiting = "Közzé nem tett módosítások";
  const published = bar.getByRole("button", { name: "Közzétéve", exact: true });
  const arrow = page.getByRole("button", { name: "További közzétételi műveletek" });
  const publish = page.getByRole("button", { name: "Közzététel…" });
  const name = page.getByRole("textbox", { name: "Név" });
  const shot = (file) => page.screenshot({ path: path.join(artifacts, file) });
  /** The save status and the button are on the screen, in the bar at the top. */
  const atTop = async () => {
    for (const part of [saved, arrow]) {
      const box = await part.boundingBox();
      assert.ok(box.y >= 0 && box.y + box.height <= 64, "the bar stays at the top");
      assert.ok(box.x >= 0 && box.x + box.width <= page.viewportSize().width);
    }
  };
  await published.waitFor();
  assert.ok(await published.isDisabled());
  assert.equal(await page.getByText(waiting).filter({ visible: true }).count(), 0);
  await saved.getByText("Mentve").waitFor();
  await page.getByText("· 3 perce").waitFor();
  await atTop();
  await shot("publish-published.png");

  await name.fill("Test Kapcsolatok");
  await saved.getByText("Mentés…").waitFor();
  await saved.getByText("Mentve").waitFor();
  await page.getByText("· most").waitFor();
  await bar.getByText(waiting).waitFor();
  assert.equal(await page.getByText(waiting).filter({ visible: true }).count(), 1);
  const arrowTop = (await arrow.boundingBox()).y;
  await arrow.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await menu.waitFor();
  assert.ok((await menu.boundingBox()).y > arrowTop, "the menu opens downwards");
  await shot("publish-draft-menu.png");
  // Radix moves the focus between items in a timeout.
  const focused = (text) =>
    page.waitForFunction((value) => document.activeElement.textContent === value, text);
  await focused("Előnézet");
  await page.keyboard.press("ArrowDown");
  await focused("Piszkozat elvetése…");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden" });
  await page.waitForFunction((el) => el === document.activeElement, await arrow.elementHandle());

  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Piszkozat elvetése…" }).press("Enter");
  await page.getByRole("dialog").getByRole("button", { name: "Piszkozat elvetése" }).click();
  await published.waitFor();
  assert.equal(await name.inputValue(), "Test Érzelmek");

  // Publishing saves first; saving by keyboard never publishes.
  await name.fill("Test Barátság");
  await page.keyboard.press("ControlOrMeta+s");
  await bar.getByText(waiting).waitFor();
  assert.equal(await page.getByRole("dialog").count(), 0);
  await name.fill("Test Barátságok");
  await publish.click();
  await page.getByRole("dialog").getByRole("button", { name: "Közzététel" }).click();
  await published.waitFor();

  const nextSave = page.getByRole("combobox", { name: "A következő mentés" });
  await nextSave.selectOption("fail");
  await name.fill("Test Hiba");
  await saved.getByText("Nincs elmentve").waitFor();
  assert.ok(await publish.isDisabled());
  await page.getByRole("alert").getByText("Nem sikerült a mentés.").waitFor();
  await shot("publish-failed.png");
  await saved.getByText("Mentve").waitFor();
  await bar.getByText(waiting).waitFor();
  await nextSave.selectOption("conflict");
  await name.fill("Test Ütközés");
  await saved.getByText("A mentés szünetel").waitFor();
  await shot("publish-conflict.png");
  for (const width of [900, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await atTop();
    // There is no room for it in the bar: it stands beside the title.
    await page.getByRole("main").getByText(waiting).waitFor();
    assert.equal(await page.getByText(waiting).filter({ visible: true }).count(), 1);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot(`publish-conflict-${width}.png`);
  }
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  assert.ok(await page.evaluate(() => scrollY > 0));
  await atTop();
  await page.getByRole("alert").waitFor();
  await shot("publish-conflict-mobile.png");
  await page.getByRole("button", { name: "Az enyém maradjon" }).click();
  await saved.getByText("Mentve").waitFor();
  await page.getByRole("main").getByText(waiting).waitFor();
  assert.equal(await name.inputValue(), "Test Ütközés");
  assert.ok((await arrow.boundingBox()).height >= 44);
  await arrow.click();
  await menu.waitFor();
  await shot("publish-menu-mobile.png");
  await page.keyboard.press("Escape");
}

async function checkLabels(page, artifacts) {
  await page.goto("http://ui.test/gallery.html?layout=labels");
  await page.setViewportSize({ width: 360, height: 800 });
  const toggle = page.getByRole("button", { name: /: Események$/ });
  const rect = await toggle.boundingBox();
  assert.ok(rect.width >= 24 && rect.height >= 24);
  assert.equal(await toggle.evaluate((el) => getComputedStyle(el).opacity), "1");
  await toggle.tap();
  assert.equal(await toggle.getAttribute("aria-expanded"), "false");
  assert.ok(await page.getByRole("link", { name: "Fórum" }).isHidden());
  await toggle.tap();
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  await toggle.tap();
  await page.getByRole("button", { name: "English" }).focus();
  await page.keyboard.press("Tab");
  assert.ok(await toggle.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await toggle.getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator("li:has(> a[href='#forum']) button").count(), 0);
  await page.getByRole("button", { name: "English" }).click();
  assert.equal(await page.locator("input[type=date]").getAttribute("lang"), "en");
  await page.getByRole("button", { name: "Magyar" }).click();

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Naptár megnyitása" }).first().waitFor();
  const date = page.locator('input[name="date"]');
  await date.fill("2026. 13. 40.");
  await date.press("Enter");
  await page.getByRole("alert").waitFor();
  await page.getByRole("button", { name: "English" }).click();
  assert.equal(await date.inputValue(), "2026. 13. 40.");
  assert.equal(await page.getByRole("alert").textContent(), "Enter a valid date.");
  const select = page.getByRole("combobox");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  assert.equal(await select.getAttribute("aria-invalid"), "true");
  await page.getByText("School is required.").waitFor();
  await select.fill("No match");
  await page.getByText("No results.", { exact: true }).waitFor();
  assert.equal(await page.getByRole("combobox", { name: "School" }).count(), 1);
  await select.fill("Campus");
  await select.press("Enter");
  await select.press("Escape");
  assert.equal(await select.getAttribute("aria-invalid"), null);
  await page.getByText("Select a school.").waitFor();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  assert.equal(await page.getByRole("status").count(), 0);
  await date.fill("2026-11-25");
  await date.press("Tab");
  const start = page.locator('input[name="start"]');
  assert.equal(await start.getAttribute("placeholder"), "YYYY-MM-DD HH:MM");
  await start.fill("2026-12-12 10:00");
  await start.press("Tab");
  await page.getByRole("button", { name: "Open calendar" }).last().click();
  await page.getByRole("button", { name: "December 13, 2026" }).click();
  await page.keyboard.press("Escape");
  // Radix returns the focus in a timeout; it would take it from the slider.
  await page.waitForFunction(
    () => document.activeElement.getAttribute("aria-label") === "Open calendar",
  );
  assert.equal(await start.inputValue(), "2026-12-13 10:00");
  const thumb = page.getByRole("slider");
  assert.equal(await page.getByRole("slider", { name: "Capacity" }).count(), 1);
  await thumb.focus();
  assert.ok(await thumb.evaluate((element) => element.matches(":focus")));
  assert.match(await thumb.ariaSnapshot(), /slider "Capacity"/);
  await thumb.press("ArrowRight");
  assert.equal(await thumb.getAttribute("aria-valuenow"), "11");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByText("All changes saved.").waitFor();
  await page.getByRole("button", { name: "Magyar" }).click();
  assert.equal(await date.inputValue(), "2026. 11. 25.");
  assert.equal(await start.inputValue(), "2026. 12. 13. 10:00");
  assert.equal(await select.inputValue(), "Test Campus");
  await page.screenshot({ path: path.join(artifacts, "labels-hu.png"), fullPage: true });
  await date.fill("2026. 11.");
  await page.getByRole("button", { name: "English" }).click();
  assert.equal(await date.inputValue(), "2026. 11.");
  await page.getByRole("button", { name: "Magyar" }).click();
  assert.equal(await date.inputValue(), "2026. 11.");
  await date.fill("2026. 13. 40.");
  await date.press("Tab");
  await page.getByRole("button", { name: "Naptár megnyitása" }).first().click();
  await page.getByRole("button", { name: "2026. november 26." }).click();
  assert.equal(await date.inputValue(), "2026. 11. 26.");
  assert.ok(await date.evaluate((el) => el.validity.valid));
  await page.getByRole("button", { name: "English" }).click();
  assert.equal(await date.inputValue(), "2026-11-26");
  await page.evaluate(() => {
    document.documentElement.style.zoom = "2";
  });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.evaluate(() => {
    document.documentElement.style.zoom = "";
  });
  await page.screenshot({ path: path.join(artifacts, "labels-en.png"), fullPage: true });
  await page.setViewportSize({ width: 768, height: 1024 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 360, height: 800 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.screenshot({ path: path.join(artifacts, "labels-mobile.png"), fullPage: true });
  await page.emulateMedia({ reducedMotion: "reduce" });
  const pulse = page.locator(".animate-pulse");
  const progress = page.getByRole("progressbar");
  assert.equal(await progress.getAttribute("aria-valuenow"), "40");
  const bar = progress.locator("div");
  assert.equal(await bar.evaluate((el) => getComputedStyle(el).backgroundColor), "rgb(0, 148, 55)");
  assert.equal(await pulse.evaluate((el) => getComputedStyle(el).animationName), "none");
  assert.equal(await bar.evaluate((el) => getComputedStyle(el).transitionProperty), "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(await pulse.evaluate((el) => getComputedStyle(el).animationName), "pulse");
  assert.notEqual(await bar.evaluate((el) => getComputedStyle(el).transitionProperty), "none");
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function checkControlContrast(page) {
  const luminance = (rgb) => {
    const [r, g, b] = rgb.match(/\d+/g).map((value) => {
      const channel = Number(value) / 255;
      return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const surfaces = page.locator("[data-contrast]");
  assert.equal(await surfaces.count(), 2);
  for (const surface of await surfaces.all()) {
    const input = surface.locator("input").first();
    const colors = await input.evaluate((el) => ({
      edge: getComputedStyle(el).borderTopColor,
      background: getComputedStyle(el.closest("[data-contrast]")).backgroundColor,
    }));
    assert.equal(colors.edge, "rgb(128, 128, 128)");
    assert.ok((luminance(colors.background) + 0.05) / (luminance(colors.edge) + 0.05) >= 3);
    await input.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    assert.ok(
      await input.evaluate(
        (el) => el.matches(":focus-visible") && getComputedStyle(el).boxShadow !== "none",
      ),
    );
    assert.notEqual(
      await surface
        .locator("input[aria-invalid=true]")
        .evaluate((el) => getComputedStyle(el).borderTopColor),
      colors.edge,
    );
  }
}

async function checkDensityExamples(page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(example("density"));
  const demo = page.locator("#root");
  const row = demo.getByRole("listitem").first().locator("> div");
  const height = (item) => item.evaluate((element) => element.offsetHeight);
  await row.waitFor();
  const input = demo.getByRole("textbox");
  await input.fill("Új név");
  for (const [index, size] of [56, 44, 36].entries()) {
    const mode = demo.getByRole("radio").nth(index);
    await mode.click();
    assert.equal(await height(row), size);
    assert.equal(await height(input), index === 2 ? 36 : 44);
    assert.equal(await input.inputValue(), "Új név");
  }
  await page.setViewportSize({ width: 360, height: 800 });
  await demo.getByRole("radio", { name: /Admin/ }).waitFor({ state: "detached" });
  assert.equal(await height(row), 56);
  await demo.getByRole("radio", { name: /44 px/ }).click();
  assert.equal(await height(row), 44);
  assert.equal(await height(input), 44);

  await page.goto(example("switch"));
  const compact = demo.getByRole("switch");
  await compact.waitFor();
  const expanded = await height(demo.getByRole("list"));
  await compact.press("Space");
  assert.ok((await height(demo.getByRole("list"))) < expanded);
  await compact.press("Space");
  assert.equal(await height(demo.getByRole("list")), expanded);

  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(example("data-table"));
  const tableRow = demo.locator("tbody tr").first();
  const toggle = demo.getByRole("switch");
  await toggle.waitFor();
  const before = await height(tableRow);
  await toggle.click();
  const after = await height(tableRow);
  assert.deepEqual([before, after].sort((a, b) => a - b), [32, 36]);
  assert.ok((await demo.getByRole("status").innerText()).includes(`${after} px`));
  await toggle.click();

  await page.goto(example("button"));
  const save = demo.getByRole("button", { name: "Mentés", exact: true });
  assert.equal(await height(save), 44);
  await page.goto(example("button", "&density=admin"));
  assert.equal(await height(save), 36);
  await page.setViewportSize({ width: 360, height: 800 });
  assert.equal(await height(save), 44);
}

async function checkCentered(icon, control) {
  const [a, b] = await Promise.all([icon.boundingBox(), control.boundingBox()]);
  const offset = a.y + a.height / 2 - (b.y + b.height / 2);
  assert.ok(Math.abs(offset) < 1, `${icon} off centre by ${offset}px`);
}

async function checkIconAlignment(page) {
  const demo = page.locator("#root");
  const input = demo.locator("input").first();
  const slot = input.locator("..");
  const icon = slot.locator("svg");
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const id of ["date-time-field", "search-select"]) {
    await page.goto(example(id));
    await checkCentered(icon, input);
    await page.goto(example(id, "&density=admin"));
    await checkCentered(icon, input);
  }

  // Choosing an option replaces the chevrons with a clickable clear button.
  await input.click();
  await demo.getByRole("option").first().click();
  const clear = slot.getByRole("button");
  await checkCentered(clear.locator("svg"), input);
  await clear.click();
  assert.equal(await input.inputValue(), "");
  await page.setViewportSize({ width: 360, height: 800 });
  await checkCentered(icon, input);

  await page.goto(example("toast"));
  await demo.getByRole("button").first().click();
  const toast = page.getByRole("status");
  await checkCentered(toast.locator("> svg"), toast.getByRole("button"));
  await toast.getByRole("button").click();
}

async function checkListEditor(page) {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto(example("list-editor"));
  const demo = page.locator("#root");
  page.setDefaultTimeout(5000);
  const add = demo.getByRole("button", { name: "Új feladat", exact: true });
  const task = demo.getByRole("textbox", { name: "Új feladat", exact: true });
  await add.click();
  await task.fill("Első bejegyzés");
  await task.press("Enter");
  assert.ok(await task.evaluate((el) => el === document.activeElement && !el.value));
  await task.fill("Második bejegyzés");
  await task.press("Enter");
  await task.press("Escape");
  assert.equal(await demo.locator("[data-entry]:visible").count(), 5);
  await demo.getByRole("tab").last().click();
  const chapters = demo.locator("div[data-block]:has([data-heading])");
  const source = chapters.first().locator("[data-grip]").last();
  const target = chapters.last().locator("[data-grip]").nth(1);
  const start = await source.boundingBox(),
    end = await target.boundingBox();
  await page.mouse.move(start.x + 12, start.y + 12);
  await page.mouse.down();
  await page.mouse.move(end.x + 40, end.y + end.height - 2, { steps: 9 });
  await page.mouse.up();
  assert.equal(await chapters.last().locator("[data-grip]").count(), 4);
  assert.equal(await page.getByRole("dialog").count(), 0);
  await page.setViewportSize({ width: 360, height: 800 });
  await chapters
    .first()
    .getByRole("button", { name: /^Új cél/ })
    .click();
  const goal = demo.getByRole("textbox", { name: "Új cél", exact: true });
  await goal.fill("Új elem");
  await demo.getByRole("button", { name: "Részletek", exact: true }).click();
  await demo.getByRole("combobox").first().selectOption({ index: 2 });
  await goal.press("Enter");
  assert.ok(await goal.evaluate((el) => el === document.activeElement));
  await goal.press("Escape");
  assert.equal(await chapters.first().getByText("Új elem", { exact: true }).count(), 1);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await page.setViewportSize({ width: 1280, height: 1000 });
  await demo.getByRole("button", { name: "Új fejezet", exact: true }).click();
  const chapter = demo.getByRole("textbox", { name: "Új fejezet", exact: true });
  await chapter.fill("Közös munka");
  await chapter.press("Enter");
  await goal.press("Escape");
  const save = demo.getByRole("button", { name: "Mentés", exact: true });
  await save.click();
  assert.ok(await demo.getByText(/üres fejezethez/).isVisible());
  await chapters
    .last()
    .getByRole("button", { name: /^Új cél/ })
    .click();
  await goal.fill("Visszajelzést kér.");
  await goal.press("Enter");
  await goal.press("Escape");
  await save.click();
  assert.equal(await demo.getByText(/üres fejezethez/).count(), 0);
  await demo.getByRole("tab").first().click();
  assert.equal(await demo.locator("[data-entry]:visible").count(), 5);
  page.setDefaultTimeout(30000);
}
