// TABLE-F11 and SALE-F17 in Chrome, with the real Tables, Sales, Inventory and Kitchen apps: a waiter on the floor plan
// taps occupied table A, adds a dish to its check and sends the round, goes to the floor plan from «My apps» and taps
// occupied table B. B's check opens on the till at once, with no «You have a check in progress» about A's, and A's check
// stays open on its table with its round; Android's Back to the floor plan and table A again ask nothing either. The same
// holds for a check that Tables took off its table and seated again at another one (TABLE-F13, TABLE-F24) while the till
// was behind the floor plan, with a customer put on it there. A bar check with lines on the till, on the other hand, asks
// each time a table is tapped, also after «Cancel» and on a till mounted afresh. What a run creates — its zone
// «E2E FSW <stamp>», its tables, their checks and kitchen tickets, its product and its customer — is deleted after it.
import { expect, type Page, test } from '@playwright/test';

import { cleanUp as cleanCustomers, createCard, e2eName, spanishMobile } from './customer-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { addToTill, cleanRoom, cleanSales, linesOf, sendRound, shots, stamp, tillReady } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';
import { openApps } from './topbar';

const RUN = stamp();
const TAG = 'E2E FSW';
const ZONE = `${TAG} ${RUN}`;
const CURRENT_CHECK_KEY = 'erplora.sale.pos.currentCheck';

interface Seated {
  id: string;
  order_id: string;
}

interface TableCheck {
  status: string;
  table_id: string | null;
}

let dish: Product;
let zoneId: string;
/** A and B for the first test; C (its check taken off the table and seated again at free E) and D for the second; F and G
 *  for the bar check. */
const tables = {
  a: { id: '', number: `${RUN}A`, check: '' },
  b: { id: '', number: `${RUN}B`, check: '' },
  c: { id: '', number: `${RUN}C`, check: '' },
  d: { id: '', number: `${RUN}D`, check: '' },
  e: { id: '', number: `${RUN}E`, check: '' },
  f: { id: '', number: `${RUN}F`, check: '' },
  g: { id: '', number: `${RUN}G`, check: '' },
};

function cleanUp(): void {
  cleanCustomers();
  cleanSales();
  cleanRoom(TAG);
  cleanInventory();
}

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, '/table/floor-plan');
  dish = await createProduct(context, { name: `E2E FSW bravas ${RUN}`, sku: `E2E-FSW-${RUN}`, price: 550, tax_category_key: 'restaurant.food' });
  zoneId = (await post<{ id: string }>(context, '/table/zones', { name: ZONE })).id;
  for (const table of Object.values(tables)) {
    table.id = (await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: table.number, capacity: 4 })).id;
  }
  for (const table of [tables.a, tables.b, tables.c, tables.d, tables.f, tables.g]) {
    table.check = (await post<Seated>(context, '/table/sessions/open', { table_id: table.id, guests_count: 2 })).order_id;
    await post(context, '/sale/orders/add_line', { order_id: table.check, product_id: dish.id, quantity: '1' }, 200);
  }
  await context.close();
});

test.afterAll(() => {
  cleanUp();
});

/** The floor plan in service, on the run's zone. */
async function floorPlan(page: Page): Promise<void> {
  const floor = shown(page);
  await floor.locator('[data-testid=table-floor-mode-service]').click();
  await floor.locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
}

/** To the floor plan from «My apps», as a waiter does: the till stays mounted behind it (Ionic keeps the stack). */
async function floorPlanFromMyApps(page: Page): Promise<void> {
  const apps = await openApps(page);
  await apps.locator('[data-testid=apps-launcher-app]', { hasText: 'Tables' }).click();
  await floorPlan(page);
}

/** The table tapped on the floor plan, and the till showing its check, with nothing asked about the one it had. */
async function tapAndSee(page: Page, table: { id: string; number: string; check: string }): Promise<void> {
  await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
  await tillReady(page);
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`Table ${table.number}`);
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), CURRENT_CHECK_KEY)).toBe(table.check);
  await expect(page.locator('[data-testid=pos-dirty-body]')).toBeHidden();
}

/** The table tapped on the floor plan with the bar check on the till: «You have a check in progress», and «Cancel» keeps
 *  the bar check on the till. */
async function tapAndKeep(page: Page, table: { id: string }, bar: string): Promise<void> {
  await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
  const question = page.locator('[data-testid=pos-dirty-body]');
  await expect(question).toBeVisible();
  await page.locator('[data-testid=pos-dirty-cancel]').click();
  await expect(question).toBeHidden();
  await expect(linesOf(page, dish)).toHaveCount(1);
  expect(await page.evaluate((key) => localStorage.getItem(key), CURRENT_CHECK_KEY)).toBe(bar);
}

test('TABLE-F11, SALE-F17: from one table’s check, tapping another occupied table opens its check at once; the first stays on its table', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: 1280, height: 800 });
  try {
    await saveSessionForTheSweep(context);
    await floorPlan(page);
    await tapAndSee(page, tables.a);
    await addToTill(page, dish);
    await sendRound(page);

    await floorPlanFromMyApps(page);
    await tapAndSee(page, tables.b);

    // A's check was neither parked nor deleted: still open, on its table, with its two dishes.
    const a = await api<{ status: string; lines: { quantity: string }[] }>(context, A, 'GET', `/sale/orders/detail?order_id=${tables.a.check}`);
    expect(a.data.status).toBe('open');
    expect(a.data.lines.map((line) => line.quantity)).toEqual(['2.000']);
    const seat = await api<{ rows: TableCheck[] }>(context, A, 'GET', `/table/sessions/by_order?order_id=${tables.a.check}`);
    expect(seat.data.rows.map((row) => [row.status, row.table_id])).toEqual([['open', tables.a.id]]);

    // Back to A with Android's Back (the browser's history): no question about B's check either.
    await page.goBack();
    await floorPlan(page);
    await tapAndSee(page, tables.a);
    await shots(page, 'sale-floor-switch', async () => {
      await expect(shown(page).locator('[data-testid=pos-till]')).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

test('TABLE-F13, TABLE-F24, SALE-F17: a check taken off its table and seated again from Tables, with a customer put on it, gives way at once to another table’s check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: 1280, height: 800 });
  try {
    await floorPlan(page);
    await tapAndSee(page, tables.c);
    await addToTill(page, dish);
    await sendRound(page);

    // In Tables, with the till behind, as the waiter does it: a long press on C (a right click here) opens its window,
    // where Customers' search puts the customer on its check and «Remove table» takes the table off; then Sessions ›
    // All › «Seat again» seats the check at free table E, and the floor plan's tab goes back to the plan.
    await floorPlanFromMyApps(page);
    const card = await createCard(context, { name: e2eName('FSW'), phone: spanishMobile() });
    const seat = await api<{ rows: Seated[] }>(context, A, 'GET', `/table/sessions/by_order?order_id=${tables.c.check}`);
    await shown(page).locator(`[data-testid=table-floor-tile-${tables.c.id}]`).click({ button: 'right' });
    const sheet = page.locator('ion-modal[data-testid=table-sheet]');
    // The till behind has its own customer search: the one of the window is the one nested in it.
    await sheet.locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal][data-parent-ion-modal]');
    await search.locator('[data-testid=customer-picker-search] input').fill(card.name);
    await search.locator(`[data-testid=customer-picker-result-${card.id}]`).click();
    await expect(search).toBeHidden();
    await sheet.locator('[data-testid=table-sheet-action-park]').click();
    await expect(sheet).toBeHidden();
    await shown(page).locator('[data-testid=tab-sessions]').click();
    await shown(page).locator('[data-testid=table-sessions-segment-all]').click();
    const row = `table-sessions-row-${seat.data.rows[0].id}`;
    await shown(page).locator(`[data-testid=${row}-menu]`).click();
    await page.locator(`ion-popover [data-testid=${row}-restore]`).click();
    const restore = page.locator('ion-modal[data-testid=table-restore]');
    await restore.locator('[data-testid=table-restore-table]').click();
    await page.locator('ion-popover.select-popover ion-radio').filter({ hasText: tables.e.number }).click();
    await page.locator('ion-popover.select-popover').waitFor({ state: 'detached' });
    await restore.locator('[data-testid=table-restore-submit]').click();
    await expect(restore).toBeHidden();
    await shown(page).locator('[data-testid=tab-floor-plan]').click();

    await floorPlan(page);
    await tapAndSee(page, tables.d);

    // C's check was neither parked nor deleted: still open, at E, with its round.
    const c = await api<{ status: string; lines: { quantity: string }[] }>(context, A, 'GET', `/sale/orders/detail?order_id=${tables.c.check}`);
    expect(c.data.status).toBe('open');
    expect(c.data.lines.map((line) => line.quantity)).toEqual(['2.000']);
    const now = await api<{ rows: TableCheck[] }>(context, A, 'GET', `/table/sessions/by_order?order_id=${tables.c.check}`);
    expect(now.data.rows.map((row) => [row.status, row.table_id])).toEqual([['open', tables.e.id]]);
  } finally {
    await context.close();
  }
});

test('SALE-F17, TABLE-F11: with a bar check on the till, each occupied table tapped asks first, also after «Cancel» and on a till mounted afresh', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos', { width: 1280, height: 800 });
  try {
    await tillReady(page);
    await addToTill(page, dish);
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), CURRENT_CHECK_KEY)).not.toBeNull();
    const bar = (await page.evaluate((key) => localStorage.getItem(key), CURRENT_CHECK_KEY)) as string;

    await floorPlanFromMyApps(page);
    await tapAndKeep(page, tables.f, bar);
    await page.goBack();
    await floorPlan(page);
    await tapAndKeep(page, tables.g, bar);
    // Home from the menu, as Android's Back from the till does, takes the till away: the next tap mounts it afresh.
    await page.locator('ion-menu.dash-menu [data-testid=nav-home]').click();
    await expect(page).toHaveURL(`${A}/`);
    await floorPlanFromMyApps(page);
    await tapAndKeep(page, tables.f, bar);
    // The app loaded again on the floor plan: the till the tap mounts knows its bar check before it has read its lines.
    for (const table of [tables.g, tables.g]) {
      await page.goto('/table/floor-plan');
      await floorPlan(page);
      await tapAndKeep(page, table, bar);
    }

    const check = await api<{ status: string; lines: { quantity: string }[] }>(context, A, 'GET', `/sale/orders/detail?order_id=${bar}`);
    expect(check.data.status).toBe('open');
    expect(check.data.lines.map((line) => line.quantity)).toEqual(['1.000']);
  } finally {
    await context.close();
  }
});
