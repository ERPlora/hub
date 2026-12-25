// TABLE-F13, SALE-F19, KITCHEN-F18 and KITCHEN-F05 on the screen, against the real API: a party seated at a table with
// a round in the kitchen is taken off it from the till («Choose table» → «Remove from table»). The check loses the
// title the table gave it, a dish sent afterwards goes to the kitchen without the table, the round sent before stops
// saying it, and the floor plan shows the table available. A title a person wrote stays on the check and its rounds.
// What a run creates (its zone, its tables, their checks, its dish and its kitchen tickets) is deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { capture } from './kitchen-helpers';
import type { Product } from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { addToTill, cleanRoom, cleanSales, cleanTill, dishForTheTill, openTillCart, sendRound, shots, stamp, tillReady } from './sale-helpers';
import { post } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { zoneWithTable } from './table-zone';

const RUN = stamp();
const TAG = 'E2E UNT';
const CURRENT_CHECK_KEY = 'erplora.sale.pos.currentCheck';

let dish: Product;

const heading = (page: Page): Locator => shown(page).locator('[data-testid=pos-check-title]');

/** The run's table `number`, seated, with a round of its check already in the kitchen and that check on the till. */
async function seatedWithARound(page: Page, context: BrowserContext, number: string): Promise<{ zoneId: string; tableId: string; orderId: string }> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  const room = await zoneWithTable(context, `${TAG} ${number}`, number);
  const { order_id: orderId } = await post<{ order_id: string }>(context, '/table/sessions/open', { table_id: room.tableId, guests_count: 2 }, 201);
  await post(context, '/sale/orders/add_line', { order_id: orderId, product_id: dish.id, quantity: '1' }, 200);
  await post(context, '/kitchen/tickets/send', { order_id: orderId }, 201);
  await page.evaluate(([key, id]) => localStorage.setItem(key!, id!), [CURRENT_CHECK_KEY, orderId]);
  await page.reload();
  await tillReady(page);
  await expect(heading(page)).toHaveValue(`Table ${number}`);
  return { ...room, orderId };
}

async function removeFromTable(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  const sheet = page.locator('ion-modal[data-testid=pos-table]');
  await sheet.locator('[data-testid=pos-table-remove]').click();
  await expect(sheet).toBeHidden();
  await expect(shown(page).locator('[data-testid=pos-table-chip]')).toHaveCount(0);
}

/** The cards on Kitchen → Display of the rounds of the check `orderId`, by their label. */
async function cardLabels(page: Page, context: BrowserContext, orderId: string): Promise<Locator[]> {
  const rounds = await api<{ tickets: { id: string }[] }>(context, A, 'GET', `/kitchen/tickets/by_order?order_id=${orderId}`);
  expect(rounds.status, JSON.stringify(rounds.data)).toBe(200);
  await page.goto(`${A}/kitchen/display`);
  await page.evaluate(() => localStorage.removeItem('kitchen.display.station'));
  await page.reload();
  return rounds.data.tickets.map(({ id }) => shown(page).locator(`[data-testid=kitchen-card-${id}-label]`));
}

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanSales();
  cleanRoom(TAG);
  dish = await dishForTheTill(browser, 'UNT', RUN);
});

test.afterAll(() => {
  cleanSales();
  cleanRoom(TAG);
  cleanTill();
});

test('TABLE-F13: a check taken off its table says it no more at the till, in the kitchen nor on the plan', async ({ page, context }) => {
  const number = `5${RUN}`;
  const { zoneId, tableId, orderId } = await seatedWithARound(page, context, number);

  await removeFromTable(page);
  await expect(heading(page)).toHaveValue('');
  await saveSessionForTheSweep(context);
  await shots(page, 'table-removed-till', async () => {
    await openTillCart(page);
    await expect(shown(page).locator('[data-testid=pos-check-context-empty]')).toBeVisible();
    await settled(page);
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await addToTill(page, dish);
  await sendRound(page);

  const labels = await cardLabels(page, context, orderId);
  expect(labels).toHaveLength(2);
  for (const label of labels) await expect(label).toHaveText('Dine in');
  await capture(page, 'F05-table-removed', async () => {
    await labels[1]!.scrollIntoViewIfNeeded();
    await expect(labels[1]!).toBeInViewport();
  });

  await page.goto(`${A}/table/floor-plan`);
  await shown(page).locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
  await expect(shown(page).locator(`[data-testid=table-floor-tile-${tableId}]`)).toContainText('Available');
});

test('TABLE-F13: a title a person wrote stays on the check and its rounds', async ({ page, context }) => {
  const { orderId } = await seatedWithARound(page, context, `6${RUN}`);
  const written = `Ana ${RUN}`;
  await heading(page).fill(written);
  await heading(page).press('Enter');
  await expect
    .poll(async () => (await api<{ label: string }>(context, A, 'GET', `/sale/orders/detail?order_id=${orderId}`)).data.label)
    .toBe(written);

  await removeFromTable(page);

  await expect(heading(page)).toHaveValue(written);
  const [label] = await cardLabels(page, context, orderId);
  await expect(label!).toHaveText(written);
});
