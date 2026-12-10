// TABLE-F11 and SALE-F17 in Chrome, with the real Tables, Sales, Inventory and Kitchen apps: a waiter on the floor plan
// taps occupied table A, adds a dish to its check and sends the round, goes to the floor plan from «My apps» and taps
// occupied table B. B's check opens on the till at once, with no «You have a check in progress» about A's, and A's check
// stays open on its table with its round; Android's Back to the floor plan and table A again ask nothing either. What a
// run creates — its zone «E2E FSW <stamp>», its two tables, their checks and kitchen tickets, its product — is deleted
// after it.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { addToTill, cleanRoom, cleanSales, sendRound, shots, stamp, tillReady } from './sale-helpers';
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
const tables = { a: { id: '', number: `${RUN}A`, check: '' }, b: { id: '', number: `${RUN}B`, check: '' } };

function cleanUp(): void {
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
  for (const table of [tables.a, tables.b]) {
    table.id = (await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: table.number, capacity: 4 })).id;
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
