// flow: KITCHEN-F01, KITCHEN-F02, KITCHEN-F03, KITCHEN-F04 — Kitchen → Stations in Chrome, by hand, with the real
// Inventory app: «Add station» creates one (a name another live station has is refused inside the panel); a tap on
// its row edits, renames and deactivates it; «Route» sends a product and a category of the catalogue to a station
// and «Remove» takes a route away; «Delete» asks first, refuses a station with routes and deletes it once it has
// none. The list keeps its rows on a phone and on a tablet and the panel has one main button. The printer of a
// station is chosen among the business's printers of Printing; one it does not have is refused under its field.
// Each screen in 390×844, 834×1112 and 1440×900 (`APP-KITCHEN-<flow>-<size>`). What a run creates — stations and a
// printer «E2E KST <run> …», products `E2E-KST-<run>-…` and the category «E2E KST <run>» — is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { capture, SIZES } from './kitchen-helpers';
import { stamp } from './sale-helpers';
import { ownerPage, pick, rowAction } from './service-helpers';

const RUN = stamp();
const TAG = `E2E KST ${RUN}`;
const GRILL = `${TAG} Grill`;
const BAR = `${TAG} Bar`;
const PASTRY = `${TAG} Pastry`;
const PRINTER = `${TAG} Cocina`;
const CATEGORY = `${TAG} Drinks`;

let burger: Product;

function cleanRun(): void {
  const stations = "select id from kitchen_station where name like 'E2E KST %'";
  psql(
    [
      `delete from kitchen_productroute where station_id in (${stations}) or product_id in (select id from inventory_product where sku like 'E2E-KST-%')`,
      `delete from kitchen_categoryroute where station_id in (${stations}) or category_id in (select id from inventory_category where name like 'E2E KST %')`,
      `update kitchen_ticketitem set station_id = null where station_id in (${stations})`,
      `delete from kitchen_station where id in (${stations})`,
    ].join('; '),
  );
  for (const column of ['receipt_printer_id', 'kitchen_printer_id', 'bar_printer_id', 'label_printer_id']) {
    psql(`update printing_settings set ${column} = null where ${column} in (select id from printing_printer where name like 'E2E KST %')`);
  }
  psql("delete from printing_printer where name like 'E2E KST %'");
}

async function stationId(context: BrowserContext, name: string): Promise<string> {
  const res = await api<{ rows: { id: string; name: string }[] }>(context, A, 'GET', `/kitchen/stations?search=${encodeURIComponent(name)}&limit=10`);
  expect(res.status).toBe(200);
  const found = res.data.rows.find((row) => row.name === name);
  expect(found, `station ${name}`).toBeTruthy();
  return found!.id;
}

/** Picks `text` in an `ion-select` (popover interface). */
async function choose(page: Page, select: Locator, text: string): Promise<void> {
  await select.click();
  await page.locator('ion-popover.select-popover ion-radio').filter({ hasText: new RegExp(`^\\s*${text}\\s*$`) }).click();
  await page.locator('ion-popover.select-popover').waitFor({ state: 'detached' });
}

const row = (page: Page, name: string): Locator => shown(page).locator('[data-testid=kitchen-stations-row]').filter({ hasText: name }).first();
const route = (page: Page, text: string): Locator => shown(page).locator('[data-testid=kitchen-routing-row]').filter({ hasText: text }).first();

test.beforeAll(async ({ browser }) => {
  cleanRun();
  cleanInventory();
  const { context } = await ownerPage(browser, '/kitchen/stations');
  burger = await createProduct(context, { name: `${TAG} Burger`, sku: `E2E-KST-${RUN}-BUR`, price: 1200, tax_category_key: 'restaurant.food' });
  const category = await api(context, A, 'POST', '/inventory/categories', { name: CATEGORY });
  expect(category.status, JSON.stringify(category.data)).toBe(201);
  await context.close();
});

test.afterAll(() => {
  cleanRun();
  cleanInventory();
});

test('KITCHEN-F01, F02: «Add station» creates one, a taken name is refused in the panel, and a tap on its row edits it', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/stations', { width: 1440, height: 900 });
  try {
    const view = shown(page);
    await view.locator('[data-testid=kitchen-stations-primary-action]').click();
    const form = page.locator('ion-modal[data-testid=kitchen-station-form]');
    await expect(form).toBeVisible();
    // The panel has one main button, its own.
    await expect(form.locator('[data-testid=kitchen-station-form-submit]')).toHaveText('Create station');
    await form.locator('[data-testid=kitchen-station-form-name] input').fill(GRILL);
    await choose(page, form.locator('[data-testid=kitchen-station-form-printer_usage]'), 'Bar');
    await capture(page, 'KITCHEN-F01', async () => {
      await expect(form.locator('[data-testid=kitchen-station-form-submit]')).toBeInViewport();
    });
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(row(page, GRILL)).toContainText('Screen and paper');
    await expect(row(page, GRILL)).toContainText('Bar');
    await expect(row(page, GRILL)).toContainText('Yes');

    // The same name again is refused under it, in the panel, which stays open; another name takes the reason away at once.
    await view.locator('[data-testid=kitchen-stations-primary-action]').click();
    await form.locator('[data-testid=kitchen-station-form-name] input').fill(GRILL);
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    const stationName = form.locator('[data-testid=kitchen-station-form-name]');
    await expect(stationName).toContainText('There is already a station with that name.');
    await stationName.locator('input').fill(BAR);
    await expect(stationName).not.toContainText('There is already a station with that name.');
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(row(page, BAR)).toBeVisible();

    // On a phone and on a tablet the list keeps its rows in view.
    // The station's colour stays beside its name however narrow the column (it shrank to nothing at 834 and 390).
    for (const size of SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await row(page, GRILL).scrollIntoViewIfNeeded();
      await expect(row(page, GRILL)).toBeInViewport();
      const dot = await row(page, GRILL).locator('.kitchen-stations__dot').boundingBox();
      expect(dot?.width ?? 0, `${size.label}: the colour dot keeps its size`).toBeGreaterThan(8);
    }
    // On a tablet or a phone on its side, editing a station keeps the list with its rows (it shrank
    // to the toolbar while the edit box was open).
    for (const size of [{ width: 1024, height: 600 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
      await page.setViewportSize(size);
      await row(page, GRILL).click();
      await expect(form.locator('[data-testid=kitchen-station-form-name] input')).toHaveValue(GRILL);
      await form.locator('[data-testid=kitchen-station-form-cancel]').click();
      await expect(form).toBeHidden();
      await row(page, BAR).scrollIntoViewIfNeeded();
      await expect(row(page, BAR), `${size.width}×${size.height}`).toBeInViewport();
      const box = await row(page, BAR).boundingBox();
      expect(box?.height ?? 0, `${size.width}×${size.height}: the row keeps its height`).toBeGreaterThan(20);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // KITCHEN-F02: a tap on the row opens «Edit station»; renamed and deactivated.
    await row(page, BAR).click();
    await expect(form.locator('[data-testid=kitchen-station-form-name] input')).toHaveValue(BAR);
    await form.locator('[data-testid=kitchen-station-form-name] input').fill(`${BAR} 2`);
    await form.locator('[data-testid=kitchen-station-form-is_active]').click();
    await capture(page, 'KITCHEN-F02', async () => {
      await expect(form.locator('[data-testid=kitchen-station-form-submit]')).toBeInViewport();
    });
    await expect(form.locator('[data-testid=kitchen-station-form-submit]')).toHaveText('Save');
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(row(page, `${BAR} 2`)).toContainText('No');
    const saved = await api<{ rows: { name: string; is_active: boolean }[] }>(context, A, 'GET', `/kitchen/stations?search=${encodeURIComponent(BAR)}&limit=10`);
    expect(saved.data.rows.map((station) => [station.name, station.is_active])).toEqual([[`${BAR} 2`, false]]);
  } finally {
    await context.close();
  }
});

test('KITCHEN-F04, F03: «Route» sends a product and a category to a station, «Remove» takes one away, and «Delete» waits until nothing is routed', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/stations', { width: 1440, height: 900 });
  try {
    const view = shown(page);
    const grill = await stationId(context, GRILL);
    await expect(row(page, GRILL)).toBeVisible();

    // KITCHEN-F04: the product by its name, from the station's own «Route».
    await rowAction(page, 'kitchen-stations', grill, 'route');
    const form = page.locator('ion-modal[data-testid=kitchen-route-form]');
    await expect(form).toBeVisible();
    await expect(form.locator('[data-testid=kitchen-route-form-station]')).toContainText(GRILL);
    await pick(page, 'kitchen-route-form-product', burger.sku, burger.name);
    await capture(page, 'KITCHEN-F04', async () => {
      await expect(form.locator('[data-testid=kitchen-route-form-submit]')).toBeInViewport();
    });
    await form.locator('[data-testid=kitchen-route-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(route(page, burger.name)).toContainText('Product');
    await expect(route(page, burger.name)).toContainText(GRILL);

    // The category, from the routing's own «Route».
    await view.locator('[data-testid=kitchen-routing-primary-action]').click();
    await choose(page, form.locator('[data-testid=kitchen-route-form-station]'), GRILL);
    await form.locator('[data-testid=kitchen-route-form-kind] ion-segment-button').filter({ hasText: 'Category' }).click();
    await pick(page, 'kitchen-route-form-category', CATEGORY, CATEGORY);
    await form.locator('[data-testid=kitchen-route-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(route(page, CATEGORY)).toContainText('Category');

    // KITCHEN-F03: with routes, «Delete» asks and then says why it cannot.
    await rowAction(page, 'kitchen-stations', grill, 'delete');
    const dialog = page.locator('ion-modal[data-testid=kitchen-stations-delete]');
    await expect(dialog).toContainText(`Delete “${GRILL}”?`);
    await capture(page, 'KITCHEN-F03', async () => {
      await expect(dialog.locator('[data-testid=kitchen-stations-delete-submit]')).toBeInViewport();
    });
    await dialog.locator('[data-testid=kitchen-stations-delete-submit]').click();
    await expect(dialog).toContainText('This station cannot be deleted');
    await dialog.locator('[data-testid=kitchen-stations-delete-cancel]').click();
    await expect(row(page, GRILL)).toBeVisible();

    // «Remove» on each route; then the station goes.
    await route(page, burger.name).locator('[data-testid$=-remove]').click();
    await expect(route(page, burger.name)).toHaveCount(0);
    await route(page, CATEGORY).locator('[data-testid$=-remove]').click();
    await expect(route(page, CATEGORY)).toHaveCount(0);
    await rowAction(page, 'kitchen-stations', grill, 'delete');
    await dialog.locator('[data-testid=kitchen-stations-delete-submit]').click();
    await expect(row(page, GRILL)).toHaveCount(0);
    // Its name is free again (KITCHEN-F01).
    expect((await api(context, A, 'POST', '/kitchen/stations', { name: GRILL })).status).toBe(201);
  } finally {
    await context.close();
  }
});


test('KITCHEN-F01: the printer of a station is one of the business’s, chosen in the panel; one it does not have is refused', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/stations', { width: 1440, height: 900 });
  try {
    const printer = await api(context, A, 'POST', '/printing/printers', { name: PRINTER, kind: 'network', address: '10.0.0.62', usage: 'kitchen' });
    expect(printer.status, JSON.stringify(printer.data)).toBe(201);
    const refused = await api<{ error: { code: string; fields: Record<string, string> } }>(context, A, 'POST', '/kitchen/stations', {
      name: PASTRY,
      printer_name: 'Kitchen',
    });
    expect(refused.status).toBe(422);
    expect(refused.data.error.code).toBe('kitchen.station_printer_unknown');
    expect(refused.data.error.fields.printer_name).toContain(PRINTER);

    await shown(page).locator('[data-testid=kitchen-stations-primary-action]').click();
    const form = page.locator('ion-modal[data-testid=kitchen-station-form]');
    await form.locator('[data-testid=kitchen-station-form-name] input').fill(PASTRY);
    const select = form.locator('[data-testid=kitchen-station-form-printer_name]');
    await expect(select).toContainText('Printer of its function');
    await select.click();
    await expect(page.locator('ion-popover.select-popover ion-radio').filter({ hasText: PRINTER })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.locator('ion-popover.select-popover').waitFor({ state: 'detached' });
    await choose(page, select, PRINTER);
    await capture(page, 'KITCHEN-F01-printer', async () => {
      await expect(select).toContainText(PRINTER);
      await expect(form.locator('[data-testid=kitchen-station-form-submit]')).toBeInViewport();
    });
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(row(page, PASTRY)).toContainText(PRINTER);
    const saved = await api<{ rows: { name: string; printer_name: string }[] }>(context, A, 'GET', `/kitchen/stations?search=${encodeURIComponent(PASTRY)}&limit=10`);
    expect(saved.data.rows.map((station) => [station.name, station.printer_name])).toEqual([[PASTRY, PRINTER]]);
  } finally {
    await context.close();
  }
});

test('KITCHEN-F01: with the routing under it, the list of stations shows every row and the page scrolls, not the list', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/stations', { width: 1280, height: 800 });
  const names = [1, 2, 3, 4].map((n) => `${TAG} Row ${n}`);
  try {
    for (const name of names) {
      const created = await api(context, A, 'POST', '/kitchen/stations', { name });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
    }
    await page.reload();
    const list = shown(page).locator('.data-table', { has: page.locator('[data-testid=kitchen-stations-row]') });
    for (const size of [{ width: 1280, height: 800 }, { width: 800, height: 1280 }, ...SIZES]) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await expect(row(page, names[3])).toBeAttached();
      // On a tablet on its side the list kept two rows and a half and scrolled inside, the third one cut in half.
      const hidden = await list.locator('.data-table__scroll').evaluate((box) => box.scrollHeight - box.clientHeight);
      expect(hidden, `${size.width}×${size.height}: rows hidden inside the list`).toBeLessThanOrEqual(1);
    }
  } finally {
    psql(`delete from kitchen_station where name like '${TAG} Row %'`);
    await context.close();
  }
});
