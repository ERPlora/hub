// flow: KITCHEN-F01, KITCHEN-F02, KITCHEN-F03, KITCHEN-F04 — Kitchen → Stations in Chrome, by hand, with the real
// Inventory app: «Add station» creates one (a name another live station has is refused inside the panel); a tap on
// its row edits, renames and deactivates it; its window ticks the categories and the single products of the catalogue
// it receives, which its row's «Receives» says, and unticking them takes them away; a station switched off refuses
// what is new inside its window; «Delete» asks first, refuses a station that receives something and deletes it once
// it receives nothing. The list keeps its rows on a phone and on a tablet and the panel has one main button. The printer of a
// station is chosen among the business's printers of Printing; one it does not have is refused under its field.
// Each screen in 390×844, 834×1112 and 1440×900 (`APP-KITCHEN-<flow>-<size>`). What a run creates — stations and a
// printer «E2E KST <run> …», products `E2E-KST-<run>-…` and the category «E2E KST <run>» — is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { capture, SIZES } from './kitchen-helpers';
import { stamp } from './sale-helpers';
import { ownerPage, rowAction } from './service-helpers';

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

/** Ticks or unticks the option holding `text` in a multiple `ion-select` (popover interface), and closes its list. */
async function tick(page: Page, select: Locator, text: string): Promise<void> {
  await select.click();
  const popover = page.locator('ion-popover.select-popover');
  await popover.locator('ion-checkbox').filter({ hasText: text }).click();
  await page.keyboard.press('Escape');
  await popover.waitFor({ state: 'detached' });
}

/** The station's window in each size with its main button in view, then saved: it closes. */
async function captureThenSave(page: Page, form: Locator, flow: string): Promise<void> {
  const submit = form.locator('[data-testid=kitchen-station-form-submit]');
  await capture(page, flow, async () => {
    await expect(submit).toBeInViewport();
  });
  await submit.click();
  await expect(form).toBeHidden();
}

const row = (page: Page, name: string): Locator => shown(page).locator('[data-testid=kitchen-stations-row]').filter({ hasText: name }).first();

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
    await captureThenSave(page, form, 'KITCHEN-F01');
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
    await afterADoubleTap(page);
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

test('KITCHEN-F04, F03: a station\'s window ticks what it receives, a switched-off one refuses it, and «Delete» waits until it receives nothing', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/stations', { width: 1440, height: 900 });
  try {
    const grill = await stationId(context, GRILL);
    const form = page.locator('ion-modal[data-testid=kitchen-station-form]');
    const notice = form.locator('[data-testid=kitchen-station-form-routing-notice]');
    const categories = form.locator('[data-testid=kitchen-station-form-categories]');
    const products = form.locator('[data-testid=kitchen-station-form-products]');
    await expect(row(page, GRILL)).toContainText('—');

    // KITCHEN-F04: the category and the product, ticked in the station's own window.
    await row(page, GRILL).click();
    await expect(form.locator('[data-testid=kitchen-station-form-name] input')).toHaveValue(GRILL);
    await tick(page, categories, CATEGORY);
    await tick(page, products, burger.name);
    await expect(categories).toContainText(CATEGORY);
    await expect(products).toContainText(`${burger.name} (${burger.sku})`);
    await captureThenSave(page, form, 'KITCHEN-F04');
    await expect(row(page, GRILL)).toContainText(`${CATEGORY} and 1 product`);

    // A station switched off (the Bar, since KITCHEN-F02) takes nothing new: the option says where it goes today, the
    // notice what ticking it moves, and Save is refused inside the window.
    await row(page, `${BAR} 2`).click();
    await tick(page, categories, CATEGORY);
    await expect(notice).toContainText(`${CATEGORY} stops going to ${GRILL}`);
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    await expect(form).toContainText('That station is switched off: switch it on or choose another one.');
    await expect(categories).not.toHaveClass(/select-disabled/);
    await capture(page, 'KITCHEN-F04-refused', async () => {
      await notice.scrollIntoViewIfNeeded();
      await expect(notice).toBeInViewport();
    });
    await tick(page, categories, CATEGORY);
    await form.locator('[data-testid=kitchen-station-form-cancel]').click();
    await expect(form).toBeHidden();
    await expect(row(page, GRILL)).toContainText(`${CATEGORY} and 1 product`);

    // KITCHEN-F03: receiving something, «Delete» asks and then says why it cannot.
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

    // Unticked in its window, it receives nothing; then the station goes.
    await row(page, GRILL).click();
    await tick(page, categories, CATEGORY);
    await tick(page, products, burger.name);
    await expect(notice).toContainText(`${CATEGORY} goes to “No station”`);
    // A product is named with its SKU: two products may share a name.
    await expect(notice).toContainText(`${burger.name} (${burger.sku}) will go by its category or to “No station”`);
    await form.locator('[data-testid=kitchen-station-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(row(page, GRILL)).toContainText('—');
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

test('KITCHEN-F01: the stations are the page\'s only list and fill its height, with every row in view on a tablet', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/kitchen/stations', { width: 1280, height: 800 });
  const names = [1, 2, 3, 4].map((n) => `${TAG} Row ${n}`);
  try {
    for (const name of names) {
      const created = await api(context, A, 'POST', '/kitchen/stations', { name });
      expect(created.status, JSON.stringify(created.data)).toBe(201);
    }
    await page.reload();
    const lists = shown(page).locator('.data-table');
    const list = lists.filter({ has: page.locator('[data-testid=kitchen-stations-row]') });
    for (const size of [{ width: 1280, height: 800 }, { width: 800, height: 1280 }, ...SIZES]) {
      const at = `${size.width}×${size.height}`;
      await page.setViewportSize({ width: size.width, height: size.height });
      await expect(row(page, names[3])).toBeAttached();
      await expect(lists, `${at}: one list on the page`).toHaveCount(1);
      // On a tablet on its side the stations kept two rows and a half above the routing, the third one cut in half.
      const hidden = await list.locator('.data-table__scroll').evaluate((box) => box.scrollHeight - box.clientHeight);
      expect(hidden, `${at}: rows hidden inside the list`).toBeLessThanOrEqual(1);
      const gap = await list.evaluate((table) => {
        const content = table.closest('ion-content')!.getBoundingClientRect();
        return content.bottom - table.getBoundingClientRect().bottom;
      });
      expect(gap, `${at}: room left under the list`).toBeLessThanOrEqual(32);
    }
  } finally {
    psql(`delete from kitchen_station where name like '${TAG} Row %'`);
    await context.close();
  }
});
