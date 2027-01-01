// What answers «Send order» is seen on the customer's phone, whatever they were looking at (ONLINE_ORDER-F04, F09): a
// dish taken off the menu while they choose is refused under its own line, in sight, and the menu behind stops offering
// it; so is an option that is gone, by its name; without a connection, the sheet says in sight that it could not confirm
// whether the order was sent. An order that is sent says so in sight, though the last dish was picked at the end of the
// menu. An order that was waiting when its option went names the option and its dish to whoever accepts it
// (ONLINE_ORDER-F05). The run's tables, dishes, group and zone are removed after it.
// flow: ONLINE_ORDER-F03 ONLINE_ORDER-F04 ONLINE_ORDER-F05 ONLINE_ORDER-F09
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import {
  endPhoneRun,
  forgetThePickups,
  newTableCode,
  openTodayForPickup,
  type PhoneRun,
  runTable,
  sendPickup,
  startPhoneRun,
  UNCONFIRMED,
} from './online-order-helpers';
import { expectApart } from './gaps';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { toasts } from './toast-helpers';

const RUN = stamp();
const COFFEE = `e2e Coffee ${RUN}`;
const NAME = `e2e Eva ${RUN}`;
/** Enough dishes to fill more than the tallest screen: the last one is far below «Your orders». */
const DISHES = 16;

let started: PhoneRun;
let groupId = '';
let openToday = '';
let later = '';
const dishes: string[] = [];

/** What the owner does through the API, which takes it. */
async function done<T = { id: string }>(path: string, body: Record<string, unknown>): Promise<T> {
  const answer = await api<T>(started.owner, A, 'POST', path, body);
  expect(answer.status, `${path}: ${JSON.stringify(answer.data)}`).toBeLessThan(300);
  return answer.data;
}

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, `e2e Sight ${RUN}`, { name: COFFEE, sku: `E2E-SIGHT-${RUN}`, price: 150 });
  for (let i = 0; i < DISHES; i++) {
    const place = String(i).padStart(2, '0');
    dishes.push((await createProduct(started.owner, { name: `e2e Tapa ${place} ${RUN}`, sku: `E2E-SIGHT-${place}-${RUN}`, price: 300 })).id);
  }
  groupId = (await done('/modifier/groups', { name: `e2e Milk ${RUN}`, max_choices: 1 })).id;
  await done('/modifier/links/attach', { group_id: groupId, product_id: started.run.productId });
  ({ openToday, later } = await openTodayForPickup(started.owner, `e2e Abierto ${RUN}`));
});

test.afterAll(async () => {
  if (!started) return;
  try {
    await forgetThePickups(started.owner, NAME, openToday);
    if (groupId) await done('/modifier/groups/delete', { id: groupId });
    for (const id of dishes) await done('/inventory/products/delete', { id });
  } finally {
    await endPhoneRun(started);
  }
});

/** `said` is whole on screen once the page is still. */
async function inSight(phone: Page, said: Locator): Promise<void> {
  await expect(said).toBeInViewport({ ratio: 0.95 });
  await settled(phone);
  await expect(said).toBeInViewport({ ratio: 0.95 });
}

const onTheMenu = (phone: Page, id: string) => shown(phone).locator(`[data-testid=oo-menu-dish-${id}]`);

/** The dishes `ids` added as they come (`option` picked in the last one) and the order opened: its sheet. */
async function order(phone: Page, ids: string[], option = ''): Promise<Locator> {
  for (const id of ids) {
    await onTheMenu(phone, id).click();
    const add = phone.locator('[data-testid=oo-menu-sheet-submit]').last();
    if (option && id === ids.at(-1)) await phone.locator(`[data-testid=oo-pick-${option}]`).last().click();
    await add.click();
    await expect(phone.locator('ion-modal[data-testid=oo-menu-sheet].show-modal')).toHaveCount(0);
  }
  await phone.locator('[data-testid=oo-order-view]').click();
  return phone.locator('[data-testid=oo-order-sheet]').last();
}

const pressSend = (phone: Page) => phone.locator('[data-testid=oo-order-sheet-submit]').last().click();

for (const [place, size] of THREE_SIZES.entries()) {
  const label = `${size.width}x${size.height}`;

  test(`a dish taken off the menu is refused under its line, and the order sent is in sight at ${label}`, async () => {
    const { owner, phone } = started;
    await phone.setViewportSize(size);
    await phone.goto(`${A}/p/a/order/${await newTableCode(owner, await runTable(started, `94${place}`))}`);
    // The gone one is the second line of many: as many as leave it out of what the sheet shows at its foot.
    const picked = dishes.slice(DISHES - 12);
    const gone = picked[1];
    const sheet = await order(phone, picked);
    await done('/inventory/products/update', { id: gone, show_on_website: false });
    try {
      await sheet.locator('[data-testid=oo-order-total]').scrollIntoViewIfNeeded();
      await pressSend(phone);
      const reason = sheet.locator('[data-testid^=oo-order-refused-]');
      await expect(reason).toHaveCount(1);
      await expect(reason).toHaveAttribute('data-testid', 'oo-order-refused-2');
      await expect(reason).toContainText('This is no longer on the menu: take it out of your order and send it again.');
      await inSight(phone, reason);
      // With the dish it speaks of above it, not the next one alone.
      await expect(sheet.locator('[data-testid=oo-order-line-2]')).toBeInViewport({ ratio: 0.95 });
      await expect(onTheMenu(phone, gone)).toHaveCount(0);
      await capturedFitting(phone, `online-order-dish-gone-${label}`, label);

      await sheet.locator('[data-testid=oo-order-qty-2-minus]').click();
      await expect(reason).toHaveCount(0);
      await phone.keyboard.press('Escape');
      await expect(phone.locator('ion-modal[data-testid=oo-order-sheet].show-modal')).toHaveCount(0);
      // The customer is down at the end of the menu, where the last dish is.
      await onTheMenu(phone, dishes.at(-1)!).scrollIntoViewIfNeeded();
      await phone.locator('[data-testid=oo-order-view]').click();
      await pressSend(phone);
      const sent = shown(phone).locator('[data-testid=oo-order-sent]');
      await inSight(phone, sent);
      await expectApart(sent, `«Order sent» at ${label}`);
      await expect(shown(phone).locator('[data-testid^=oo-sent-order-]')).toBeInViewport();
      await capturedFitting(phone, `online-order-sent-in-sight-${label}`, label);
    } finally {
      await done('/inventory/products/update', { id: gone, show_on_website: true });
    }
  });

  test(`an option that is gone is named to the customer and to whoever accepts the order at ${label}`, async () => {
    const { owner, page, phone } = started;
    const oat = await done('/modifier/options', { group_id: groupId, name: `Oat ${place}`, price_delta: 30 });
    const tableId = await runTable(started, `95${place}`);
    const code = await newTableCode(owner, tableId);
    await phone.setViewportSize(size);
    await phone.goto(`${A}/p/a/order/${code}`);
    await order(phone, [started.run.productId], oat.id);
    await pressSend(phone);
    await expect(shown(phone).locator('[data-testid^=oo-sent-order-]')).toHaveAttribute('data-status', 'pending');

    const sheet = await order(phone, [dishes[0], started.run.productId], oat.id);
    await done('/modifier/options/delete', { id: oat.id });
    await pressSend(phone);
    const reason = sheet.locator('[data-testid=oo-order-refused-2]');
    await expect(reason).toContainText(`“Oat ${place}” is no longer offered with this dish`);
    await inSight(phone, reason);
    await capturedFitting(phone, `online-order-option-gone-${label}`, label);

    await page.setViewportSize(size);
    await page.goto(`${A}/online_order/orders`);
    const row = shown(page).locator('[data-testid=online-order-orders-row]').filter({ hasText: `Table 95${place}` });
    await rowAction(page, 'online-order-orders', (await row.getAttribute('data-id'))!, 'accept');
    await expect(toasts(page).last()).toContainText(`“Oat ${place}” is no longer offered with “${COFFEE}”.`);
    await capture(page, `online-order-accept-option-gone-${label}`);
    await expect(row).toBeVisible();
  });
}

test('ordering ahead, a dish that is gone and a lost connection are said in sight from the foot of the sheet', async () => {
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  const { phone, visitor } = started;
  await phone.setViewportSize(THREE_SIZES[0]);
  await phone.goto(`${A}/p/a/order`);
  const picked = dishes.slice(0, 4);
  const sheet = await order(phone, picked);
  await done('/inventory/products/update', { id: picked[0], show_on_website: false });
  try {
    await sendPickup(phone, sheet, NAME, later);
    const reason = sheet.locator('[data-testid=oo-order-refused-1]');
    await inSight(phone, reason);
    await expect(sheet.locator('[data-testid=oo-order-line-1]')).toBeInViewport({ ratio: 0.95 });
    await capturedFitting(phone, 'online-order-ahead-dish-gone-375x667', '375x667');

    await visitor.setOffline(true);
    await sheet.locator('[data-testid=oo-pickup-time]').scrollIntoViewIfNeeded();
    await afterADoubleTap(phone);
    await pressSend(phone);
    const offline = sheet.locator('[data-testid=oo-order-sheet-error]');
    await expect(offline).toContainText(UNCONFIRMED);
    await inSight(phone, offline);
    await capturedFitting(phone, 'online-order-ahead-offline-375x667', '375x667');
  } finally {
    await visitor.setOffline(false);
    await done('/inventory/products/update', { id: picked[0], show_on_website: true });
  }
});
