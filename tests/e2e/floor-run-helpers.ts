// A run of the specs that go from the floor plan to the till: its zone «<tag> <run>», its tables seated with a check
// that holds a dish, the floor plan in service on that zone, a customer put on a table from its window, and everything
// the run created deleted after it (its customers, checks and sales, room and products).
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { type Card, cleanUp as cleanCustomers } from './customer-helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { shown } from './page-on-view';
import { cleanRoom, cleanSales, stamp } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { openApps } from './topbar';

export interface RunTable {
  id: string;
  number: string;
  check: string;
}

/** What a run tagged `tag` created, deleted. */
export function cleanFloorRun(tag: string): void {
  cleanSales();
  cleanCustomers();
  cleanRoom(tag);
  cleanInventory();
}

/** The run's dish and its zone «<tag> <run>», with each of `tables` in it; those in `seated` (all, by default) are
 *  seated with a check holding one dish. Fills in their ids and checks. */
export async function setUpFloorRun(
  context: BrowserContext,
  run: { tag: string; stamp: string; tables: RunTable[]; seated?: RunTable[] },
): Promise<{ dish: Product; zoneId: string }> {
  const code = run.tag.replace(/\s+/g, '-');
  const dish = await createProduct(context, { name: `${run.tag} bravas ${run.stamp}`, sku: `${code}-${run.stamp}`, price: 550, tax_category_key: 'restaurant.food' });
  const zoneId = (await post<{ id: string }>(context, '/table/zones', { name: `${run.tag} ${run.stamp}` })).id;
  for (const table of run.tables) {
    table.id = (await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: table.number, capacity: 4 })).id;
  }
  for (const table of run.seated ?? run.tables) {
    table.check = (await post<{ order_id: string }>(context, '/table/sessions/open', { table_id: table.id, guests_count: 2 })).order_id;
    await post(context, '/sale/orders/add_line', { order_id: table.check, product_id: dish.id, quantity: '1' }, 200);
  }
  return { dish, zoneId };
}

/** A spec whose run is one table, `<stamp><letter>`, seated with its check: set up before its tests and deleted after
 *  them. The zone is known once they run. */
export function oneTableRun(tag: string, letter: string): { table: RunTable; zoneId: () => string } {
  const run = stamp();
  const table: RunTable = { id: '', number: `${run}${letter}`, check: '' };
  let zoneId = '';
  test.beforeAll(async ({ browser }) => {
    cleanFloorRun(tag);
    const { context } = await ownerPage(browser, '/table/floor-plan');
    ({ zoneId } = await setUpFloorRun(context, { tag, stamp: run, tables: [table] }));
    await context.close();
  });
  test.afterAll(() => cleanFloorRun(tag));
  return { table, zoneId: () => zoneId };
}

/** The floor plan in service, on the zone `zoneId`. */
export async function floorPlanOn(page: Page, zoneId: string): Promise<void> {
  const floor = shown(page);
  await floor.locator('[data-testid=table-floor-mode-service]').click();
  await floor.locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
}

/** To the floor plan from «My apps», as a waiter does (the till stays mounted behind it: Ionic keeps the stack), in
 *  service on the zone `zoneId`. */
export async function floorPlanFromMyApps(page: Page, zoneId: string): Promise<void> {
  const apps = await openApps(page);
  await apps.locator('[data-testid=apps-launcher-app]', { hasText: 'Tables' }).click();
  await floorPlanOn(page, zoneId);
}

/** On the floor plan, a long press on table `tableId` (a right click here) opens its window, whose Customers' search
 *  puts `card` on its check. The window stays open; it is returned. */
export async function customerOnTable(page: Page, tableId: string, card: Pick<Card, 'id' | 'name'>): Promise<Locator> {
  await shown(page).locator(`[data-testid=table-floor-tile-${tableId}]`).click({ button: 'right' });
  const sheet = page.locator('ion-modal[data-testid=table-sheet]');
  // The till behind has its own customer search: the one of the window is the one nested in it.
  await sheet.locator('[data-testid=customer-search-trigger]').click();
  const search = page.locator('ion-modal[data-testid=customer-search-modal][data-parent-ion-modal]');
  await search.locator('[data-testid=customer-picker-search] input').fill(card.name);
  await search.locator(`[data-testid=customer-picker-result-${card.id}]`).click();
  await expect(search).toBeHidden();
  return sheet;
}
