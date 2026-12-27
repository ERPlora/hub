// A price the business changes while the customer has the table's menu open, on a phone without a session, in each of
// the three sizes: «Send order» saves nothing and says so in sight, the menu and the order show the new price, and
// sending again sends the order at what it shows. A price that changes a second time before sending is said and shown
// again, and the order goes at the last one. A supplement of a set menu that changes does the same. The run's table,
// zone, dish and menu are removed after it.
// flow: ONLINE_ORDER-F04
import { expect, type Page, test } from '@playwright/test';

import { turnOnMissing } from './app-commands';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { addDishAndOpenTheOrder, endPhoneRun, newTableCode, type PhoneRun, runTable, startPhoneRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
const MENU = `e2e Price menu ${RUN}`;
const CHANGED = 'A price changed while you were ordering: your order shows it now. Check it and send it again.';

let started: PhoneRun;
const ids = { combo: '', choice: '' };

/** What the owner does through the API, which takes it: the id of what it made. */
async function done(path: string, body: Record<string, unknown>, status = 200): Promise<string> {
  const answer = await api<{ id: string }>(started.owner, A, 'POST', path, body);
  expect(answer.status, `${path}: ${JSON.stringify(answer.data)}`).toBe(status);
  return answer.data.id;
}

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Price ${RUN}`, { name: `e2e Guide ${RUN}`, sku: `E2E-PRICE-${RUN}`, price: 1200 });
  const { owner, run } = started;
  await turnOnMissing(owner, A, ['combo'], run.turnedOn);
  ids.combo = await done('/combo/combos', { name: MENU, price: 1350, tax_category_key: 'product.generic' }, 201);
  await done('/combo/groups', { combo: MENU, name: 'Mains' }, 201);
  ids.choice = await done('/combo/options', { combo: MENU, group: 'Mains', product_id: run.productId, price_delta: 200 }, 201);
});

test.afterAll(async () => {
  if (!started) return;
  try {
    if (ids.combo) await api(started.owner, A, 'POST', '/combo/combos/delete', { id: ids.combo });
  } finally {
    await endPhoneRun(started);
  }
});

const pressSend = (phone: Page) => phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
const ordersOf = (tableId: string) => psql(`select coalesce(string_agg(total::text, ','), '') from online_order_order where table_id = '${tableId}'`);

/** Refused so far, the order pressed again later than a double tap goes, at `total`. */
async function sentOnceAgain(phone: Page, tableId: string, total: string): Promise<void> {
  expect(ordersOf(tableId)).toBe('');
  await afterADoubleTap(phone);
  await pressSend(phone);
  await expect(shown(phone).locator('[data-testid^=oo-sent-order-]')).toBeVisible();
  expect(ordersOf(tableId)).toBe(total);
}

for (const [place, size] of THREE_SIZES.entries()) {
  const label = `${size.width}x${size.height}`;

  test(`a dish whose price went up while ordering is said, shown and sent at its new price at ${label}`, async () => {
    const { owner, phone, run } = started;
    await done('/inventory/products/update', { id: run.productId, price: 1200 });
    const tableId = await runTable(started, `97${place}`);
    await phone.setViewportSize(size);
    await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
    const sheet = await addDishAndOpenTheOrder(phone, run.productId);
    const total = sheet.locator('[data-testid=oo-order-total]');
    await expect(total).toContainText('€12.00');

    await done('/inventory/products/update', { id: run.productId, price: 1500 });
    await pressSend(phone);
    const said = sheet.locator('[data-testid=oo-order-sheet-error]');
    await expect(said).toContainText(CHANGED);
    await expect(total).toContainText('€15.00');
    await expect(said).toBeInViewport();
    await capturedFitting(phone, `online-order-price-changed-${label}`, label);
    expect(ordersOf(tableId)).toBe('');

    await phone.keyboard.press('Escape');
    await expect(phone.locator('ion-modal[data-testid=oo-order-sheet].show-modal')).toHaveCount(0);
    await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`)).toContainText('€15.00');
    await phone.locator('[data-testid=oo-order-view]').click();
    await pressSend(phone);
    await expect(shown(phone).locator('[data-testid^=oo-sent-order-]')).toBeVisible();
    expect(ordersOf(tableId)).toBe('1500');
  });
}

test('a dish whose price changed twice while ordering is shown and sent at its last price', async () => {
  const { owner, phone, run } = started;
  await done('/inventory/products/update', { id: run.productId, price: 1200 });
  const tableId = await runTable(started, '978');
  await phone.setViewportSize(THREE_SIZES[0]);
  await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  const total = sheet.locator('[data-testid=oo-order-total]');
  const said = sheet.locator('[data-testid=oo-order-sheet-error]');
  await expect(total).toContainText('€12.00');

  await done('/inventory/products/update', { id: run.productId, price: 1500 });
  await pressSend(phone);
  await expect(said).toContainText(CHANGED);
  await expect(total).toContainText('€15.00');
  await done('/inventory/products/update', { id: run.productId, price: 1800 });
  await afterADoubleTap(phone);
  await pressSend(phone);
  await expect(said).toContainText(CHANGED);
  await expect(total).toContainText('€18.00');
  await sentOnceAgain(phone, tableId, '1800');
});

test('a supplement of a set menu that changed while ordering is said, and the menu goes at its new price', async () => {
  const { owner, phone } = started;
  await done('/combo/options/update', { id: ids.choice, price_delta: 200 });
  const tableId = await runTable(started, '979');
  await phone.setViewportSize(THREE_SIZES[0]);
  await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
  await shown(phone).locator(`[data-testid=oo-menu-combo-${ids.combo}]`).click();
  const card = phone.locator('[data-testid=oo-menu-sheet]').last();
  await card.locator(`[data-testid=oo-pick-check-${ids.choice}]`).click();
  await card.locator('[data-testid=oo-menu-sheet-submit]').click();
  await expect(phone.locator('ion-modal[data-testid=oo-menu-sheet].show-modal')).toHaveCount(0);
  await phone.locator('[data-testid=oo-order-view]').click();
  const sheet = phone.locator('[data-testid=oo-order-sheet]').last();
  const total = sheet.locator('[data-testid=oo-order-total]');
  await expect(total).toContainText('€15.50');

  await done('/combo/options/update', { id: ids.choice, price_delta: 220 });
  await pressSend(phone);
  await expect(sheet.locator('[data-testid=oo-order-sheet-error]')).toContainText(CHANGED);
  await expect(total).toContainText('€15.70');
  await sentOnceAgain(phone, tableId, '1570');
});
