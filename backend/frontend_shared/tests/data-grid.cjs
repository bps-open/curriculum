// DataGrid in a real browser: dragging, the clipboard and layout need one.
const assert = require("node:assert/strict");

/** Expects the Hungarian "data-grid" example on the page. */
module.exports = async function checkDataGrid(page) {
  await page.setViewportSize({ width: 1280, height: 900 });
  const grid = page.getByRole("grid", { name: "Költségvetési tételek" });
  await grid.waitFor();
  const row = (name) => grid.getByRole("row").filter({ hasText: name });
  const cell = (name, column) => row(name).locator(`[data-column=${column}]`);
  const order = () =>
    grid.locator("tr[data-row]").evaluateAll((rows) => rows.map((item) => item.dataset.row).join());
  const message = grid.locator("xpath=../..").getByRole("status");
  const undo = page.getByRole("button", { name: "Visszavonás" });
  const paste = (text) =>
    page.evaluate((value) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", value);
      document.body.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
      );
    }, text);
  const take = (type) =>
    page.evaluate((name) => {
      const clipboardData = new DataTransfer();
      document.body.dispatchEvent(
        new ClipboardEvent(name, { clipboardData, bubbles: true, cancelable: true }),
      );
      return clipboardData.getData("text/plain");
    }, type);
  const copy = () => take("copy");
  const drag = async (from, to, bottom = false) => {
    await from.scrollIntoViewIfNeeded();
    const a = await from.boundingBox();
    const b = await to.boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2, b.y + b.height * (bottom ? 0.8 : 0.2), { steps: 8 });
    await page.mouse.up();
  };

  // Typing replaces, Enter saves and moves down, totals follow, undo brings it back.
  await cell("Takarítás", "sep").click();
  await page.keyboard.type("-1 000,5");
  await page.keyboard.press("Enter");
  assert.match(await cell("Takarítás", "sep").innerText(), /^-1\s?000,5$/);
  assert.equal(await row("Takarítás").getByText("Módosítva").count(), 1);
  await page.keyboard.press("ControlOrMeta+z");
  assert.match(await cell("Takarítás", "sep").innerText(), /^-180\s000$/);

  // A refused value stays in the editor; Escape drops it.
  await cell("Rezsi", "oct").dblclick();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type("sok");
  await page.keyboard.press("Enter");
  const editor = grid.getByRole("textbox");
  assert.equal(await editor.getAttribute("aria-invalid"), "true");
  assert.equal(await editor.inputValue(), "sok");
  await cell("Bérleti díj", "sep").click();
  assert.equal(await editor.inputValue(), "sok");
  await page.keyboard.press("Escape");
  assert.match(await cell("Rezsi", "oct").innerText(), /^-160\s000$/);

  // Computed cells do not open.
  await cell("Rezsi", "sum").dblclick();
  assert.equal(await grid.getByRole("textbox").count(), 0);
  assert.equal(await message.innerText(), "Ez a cella nem szerkeszthető.");

  // A decimal survives opening without an edit, and copying to another cell.
  await cell("Bérleti díj", "sep").click();
  await paste("1,234");
  await page.keyboard.press("Enter");
  assert.equal(await grid.getByRole("textbox").inputValue(), "1,234");
  await page.keyboard.press("Enter");
  assert.equal(await cell("Bérleti díj", "sep").innerText(), "1,234");
  await cell("Bérleti díj", "sep").click();
  const decimal = await copy();
  await cell("Rezsi", "sep").click();
  await paste(decimal);
  assert.equal(await cell("Rezsi", "sep").innerText(), "1,234");
  await undo.click();
  // One step was the first paste: opening the cell in between saved nothing.
  await undo.click();
  assert.match(await cell("Bérleti díj", "sep").innerText(), /^-650\s000$/);
  assert.equal(await undo.isDisabled(), true);

  // Opening a dropdown shows the saved option, and confirming it saves nothing.
  await cell("Bérleti díj", "status").dblclick();
  const status = grid.getByRole("combobox");
  assert.equal(await status.inputValue(), "done");
  await page.keyboard.press("Enter");
  assert.equal(await cell("Bérleti díj", "status").innerText(), "Kész");
  assert.equal(await undo.isDisabled(), true);
  await cell("Bérleti díj", "status").dblclick();
  await status.selectOption("paused");
  assert.equal(await cell("Bérleti díj", "status").innerText(), "Szünetel");
  await undo.click();

  // Cut and paste gives a value and the blank under it back, not the value twice.
  const under = async () => [
    await cell("Rezsi", "note").innerText(),
    await cell("Takarítás", "note").innerText(),
  ];
  const before = await under();
  assert.ok(before[0] && !before[1]);
  await cell("Rezsi", "note").click();
  await page.keyboard.press("Shift+ArrowDown");
  const cut = await take("cut");
  assert.deepEqual(await under(), ["", ""]);
  await paste(cut);
  assert.deepEqual(await under(), before);
  await undo.click();
  await undo.click();

  // A clipboard without text, such as an image, changes nothing; an empty text clears.
  await cell("Bérleti díj", "sep").click();
  await page.keyboard.press("Shift+ArrowDown");
  const prevented = await page.evaluate(() => {
    const clipboardData = new DataTransfer();
    clipboardData.items.add(new File(["x"], "image.png", { type: "image/png" }));
    return !document.body.dispatchEvent(
      new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }),
    );
  });
  assert.equal(prevented, false);
  assert.match(await cell("Bérleti díj", "sep").innerText(), /^-650\s000$/);
  assert.equal(await undo.isDisabled(), true);
  await paste("");
  assert.equal(await cell("Bérleti díj", "sep").innerText(), "");
  assert.equal(await cell("Rezsi", "sep").innerText(), "");
  await undo.click();

  // A double click on a half-hidden cell stays on that cell, at any width.
  for (let width = 700; width <= 1240; width += 60) {
    await page.setViewportSize({ width, height: 900 });
    await cell("Rezsi", "sum").dblclick();
    assert.equal(await grid.getByRole("textbox").count(), 0, `double click at ${width}px`);
  }
  await page.setViewportSize({ width: 1280, height: 900 });

  // A pasted range: labels match options, bad and read-only cells are reported, one undo step.
  await cell("Bérleti díj", "status").click();
  await paste('szünetel\t10\t"1 250"\nnincs ilyen\t20\tx\n');
  assert.equal(await cell("Bérleti díj", "status").innerText(), "Szünetel");
  assert.match(await cell("Bérleti díj", "oct").innerText(), /^1\s?250$/);
  assert.equal(await cell("Rezsi", "sep").innerText(), "20");
  assert.match(await message.innerText(), /^4 cella beillesztve\. 2 kimaradt/);
  assert.equal(await copy(), "Szünetel\t10\t1250\nNyitott\t20\t-160000");
  await undo.click();
  assert.equal(await cell("Bérleti díj", "status").innerText(), "Kész");
  assert.equal(await undo.isDisabled(), true);

  // A range by mouse shows its sum; one copied value fills it.
  await cell("Bérleti díj", "sep").hover();
  await page.mouse.down();
  await cell("Takarítás", "oct").hover();
  await page.mouse.up();
  await page.getByText(/^3 sor × 2 oszlop · Összeg: -1\s940\s000/).waitFor();
  await paste("5");
  assert.equal(await cell("Takarítás", "oct").innerText(), "5");
  await undo.click();

  // Rows: by mouse, by keyboard, into another group; locked while sorted.
  assert.equal(await order(), "1,2,3,4,5,6,7,8");
  await drag(row("Bérleti díj").locator("[data-grip]"), cell("Takarítás", "name"), true);
  assert.equal(await order(), "1,2,4,5,3,6,7,8");
  await cell("Bérleti díj", "name").click();
  await page.keyboard.press("Alt+ArrowUp");
  assert.equal(await order(), "1,2,4,3,5,6,7,8");
  await undo.click();
  await undo.click();
  const byName = grid.getByRole("button", { name: "Tétel", exact: true });
  await byName.click();
  assert.equal(await order(), "3,7,6,2,4,5,1,8");
  assert.equal(await grid.getByRole("columnheader", { name: "Tétel" }).getAttribute("aria-sort"), "ascending");
  await drag(row("Rezsi").locator("[data-grip]"), cell("Bérleti díj", "name"));
  assert.equal(await order(), "3,7,6,2,4,5,1,8");
  await byName.click();
  await byName.click();
  assert.equal(await order(), "1,2,3,4,5,6,7,8");

  // One button leads back from any sort, with the headings.
  const headings = grid.getByRole("button", { name: "Bevételek", exact: true });
  await byName.click();
  assert.equal(await headings.count(), 0);
  await page.getByText("Rendezve: Tétel, növekvő").waitFor();
  const original = page.getByRole("button", { name: "Vissza az eredeti sorrendhez" });
  await original.click();
  assert.equal(await order(), "1,2,3,4,5,6,7,8");
  assert.equal(await headings.count(), 1);
  assert.equal(await original.count(), 0);

  // Columns: by mouse, by keyboard, width; dragging does not sort.
  const heads = () =>
    grid.locator("th[data-column]").evaluateAll((cells) => cells.map((item) => item.dataset.column).join());
  const head = (name) => grid.getByRole("button", { name, exact: true });
  await drag(head("Dec."), head("Szept."));
  assert.equal(await heads(), "name,status,dec,sep,oct,nov,sum,note");
  assert.equal(await order(), "1,2,3,4,5,6,7,8");
  await head("Dec.").focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Alt+ArrowRight");
  assert.equal(await heads(), "name,status,sep,oct,nov,dec,sum,note");
  const wide = (await head("Dec.").boundingBox()).width;
  await page.keyboard.press("Alt+Shift+ArrowRight");
  assert.equal((await head("Dec.").boundingBox()).width, wide + 16);
  await page.keyboard.press("Alt+Shift+ArrowLeft");

  // Folding hides rows from the arrow keys, but keeps their total.
  const running = grid.getByRole("button", { name: "Működés", exact: true });
  await running.click();
  assert.equal(await order(), "1,2,6,7,8");
  await cell("Pályázat", "name").click();
  await page.keyboard.press("ArrowDown");
  assert.match(await grid.getAttribute("aria-activedescendant"), /-6-name$/);
  await running.click();

  // New and deleted rows are named, not only coloured; deleted ones leave the totals.
  await grid.getByRole("button", { name: "Új tétel : Működés" }).click();
  assert.equal(await grid.getByText("Új", { exact: true }).count(), 1);
  await page.getByRole("button", { name: "Törlés: Takarítás" }).click();
  assert.equal(await row("Takarítás").getByText("Törölve").count(), 1);
  await undo.click();
  await undo.click();

  // Selected rows get the application's actions; one action is one undo step.
  await row("Pályázat").getByRole("checkbox").check();
  await cell("Rezsi", "name").click();
  await page.keyboard.press("Space");
  const bar = page.getByRole("group", { name: "2 sor kijelölve" });
  await bar.getByRole("button", { name: "Legyen kész" }).click();
  assert.equal(await cell("Rezsi", "status").innerText(), "Kész");
  assert.equal(await cell("Pályázat", "status").innerText(), "Kész");
  await undo.click();
  assert.equal(await cell("Rezsi", "status").innerText(), "Nyitott");
  await bar.getByRole("button", { name: "Kijelölés törlése" }).click();
  assert.equal(await bar.count(), 0);

  // A column without `sortable` does not sort.
  await head("Megjegyzés").click();
  assert.equal(await order(), "1,2,3,4,5,6,7,8");

  // Scrolled sideways, totals stay under their columns and headings stay in sight.
  await page.setViewportSize({ width: 760, height: 900 });
  const frame = grid.locator("xpath=..");
  for (const left of [90, 230, 10000]) {
    const off = await frame.evaluate((view, scroll) => {
      view.scrollLeft = scroll;
      const x = (element) => element.getBoundingClientRect().right;
      const heads = Object.fromEntries(
        [...view.querySelectorAll("th[data-column]")].map((cell) => [cell.dataset.column, x(cell)]),
      );
      return [...view.querySelectorAll("[data-total]")]
        .filter((cell) => Math.abs(x(cell) - heads[cell.dataset.total]) > 1)
        .map((cell) => cell.dataset.total);
    }, left);
    assert.deepEqual(off, [], `totals line up at ${left}px`);
    for (const heading of [
      grid.getByRole("button", { name: "Bevételek", exact: true }),
      grid.getByRole("rowheader", { name: "Egyenleg (Ft)" }),
    ]) {
      const seen = await heading.evaluate((element) => {
        element.scrollIntoView({ block: "nearest", inline: "nearest" });
        const box = element.getBoundingClientRect();
        const top = document.elementFromPoint(box.left + 20, box.top + box.height / 2);
        return element.contains(top);
      });
      assert.ok(seen, `heading stays in sight at ${left}px`);
    }
  }
  await frame.evaluate((view) => (view.scrollLeft = 0));
  await page.setViewportSize({ width: 1280, height: 900 });

  // The keyboard reaches the last cell, clear of the pinned and sticky parts.
  await cell("Támogatói díjak", "name").click();
  await page.keyboard.press("Control+End");
  const last = await cell("Téli ünnep", "note").boundingBox();
  const action = await row("Téli ünnep").getByRole("button").boundingBox();
  assert.ok(last.x + last.width <= action.x + 2);
  await page.keyboard.press("Escape");
};
