// The order-ahead page of a business that sells with prices without VAT (Sales › Settings, «Prices include VAT» off),
// end to end in a browser: a customer without a session sees the dish at its price with its VAT and orders two, and
// the order's total is the one the till charges, with the VAT added once on the line (25,00 € + 5,25 €, a cent less
// than twice the 15,13 € shown), and its line says the same. Sent, its order says that total. Seen at each size. A price
// the business changes while the customer orders is refused at «Send order», and the order is valued again at it: sent
// again, it goes at the total it shows. The setting and the dish's price go back as they were after the run, and the
// run's orders, card, dish and zones are removed.
// flow: ONLINE_ORDER-F09, ONLINE_ORDER-F11
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { addDishAndOpenTheOrder, type AheadRun, endAheadRun, sendPickup, sentAs, startAheadRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
const NAME = `e2e Iva ${RUN}`;
/** Twice a 12,50 € dish at the general VAT, as the till closes it. */
const TOTAL = /30[.,]25/;
const CHANGED = 'A price changed while you were ordering: your order shows it now. Check it and send it again.';

const priced = async (price: number) =>
  expect((await api(started.owner, A, 'POST', '/inventory/products/update', { id: started.run.productId, price })).status).toBe(200);

let started: AheadRun;
let carried = true;

test.beforeAll(async ({ browser }) => {
  started = await startAheadRun(browser, RUN, 'Iva', 1250, `I${RUN.slice(-8)}`);
  carried = (await api<{ default_tax_included: boolean }>(started.owner, A, 'GET', '/sale/settings')).data.default_tax_included;
  expect((await api(started.owner, A, 'POST', '/sale/settings', { default_tax_included: false })).status).toBe(200);
});

test.afterAll(async () => {
  try {
    await api(started.owner, A, 'POST', '/sale/settings', { default_tax_included: carried });
  } finally {
    await endAheadRun(started, [NAME]);
  }
});

test('ONLINE_ORDER-F09, F11: the dish shows its VAT and the order comes to what the till charges', async () => {
  const { phone, run, later } = started;
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  await phone.setViewportSize(THREE_SIZES[2]);
  await phone.goto(`${A}/p/a/order`);
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`)).toContainText(/15[.,]13/);
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  await sheet.locator('[data-testid=oo-order-qty-1-plus]').click();
  await expect(sheet.locator('[data-testid=oo-order-total]')).toContainText(TOTAL);
  // The line says its share of the total, never twice the price shown.
  await expect(sheet.locator('[data-testid=oo-order-line-1]')).toContainText(TOTAL);
  for (const size of THREE_SIZES) {
    await phone.setViewportSize(size);
    await expect(sheet.locator('[data-testid=oo-order-total]')).toContainText(TOTAL);
    await capture(phone, `online-order-vat-${size.width}x${size.height}`);
  }
  await sendPickup(phone, sheet, NAME, later);
  await expect(await sentAs(phone, 'pending')).toContainText(TOTAL);
});

test('ONLINE_ORDER-F09: a price that changes while ordering is valued again, and the order goes at it', async () => {
  const { phone, run, later } = started;
  test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
  await phone.setViewportSize(THREE_SIZES[0]);
  await phone.goto(`${A}/p/a/order`);
  const sheet = await addDishAndOpenTheOrder(phone, run.productId);
  const total = sheet.locator('[data-testid=oo-order-total]');
  await expect(total).toContainText(/15[.,]13/);
  try {
    await priced(1500);
    await sendPickup(phone, sheet, NAME, later);
    await expect(sheet.locator('[data-testid=oo-order-sheet-error]')).toContainText(CHANGED);
    await expect(total).toContainText(/18[.,]15/);
    await afterADoubleTap(phone);
    await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
    await expect(shown(phone).locator('[data-testid^=oo-sent-order-]').filter({ hasText: /18[.,]15/ })).toBeVisible();
  } finally {
    await priced(1250);
  }
});
