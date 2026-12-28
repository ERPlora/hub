// «Emitir factura» in «Entregar y facturar», as the owner of `a`, in Spanish: from «Nuevo pedido» on a phone (390 wide)
// and from the row of a pending order in «Pedidos» on a desk (1440 wide). Ionic keeps the window painted while it
// leaves, and every frame from «Emitir factura» until it is gone says the customer and the total it was issued for,
// never «Cliente borrado · 0,00 €». Every row carries the run's tag; the orders and the invoices go away after the file.
// flow: SALES_ORDER-F06
import { expect, type Locator, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { hook, invoicingOrders, made, orderPanel, ordersOfTheBar, pickBar, shopFor, typeBoxes } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import { watchTheWindow } from './window-frames';

invoicingOrders();

const WHO = 'sales-order-deliver-who';
const [PHONE, , DESK] = THREE_SIZES;
const deliverWindow = (page: Page) => page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');

/** «Emitir factura» pressed in `dialog`: what its header said on each frame until it was gone, and what it said before. */
async function issue(page: Page, dialog: Locator): Promise<{ before: string; seen: string[] }> {
  const before = ((await hook(dialog, WHO).textContent()) ?? '').replace(/\s+/g, ' ').trim();
  const watched = await watchTheWindow(page, 'sales-order-deliver-modal', [WHO]);
  await hook(dialog, 'sales-order-deliver-modal-submit').click();
  const seen = await watched.seen();
  await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();
  return { before, seen: seen.texts[WHO] };
}

test(`a new order issued from «Nuevo pedido» closes with its customer and its total, at ${PHONE.label}`, async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: PHONE.width, height: PHONE.height }, '/sales_order/new');
  await saveSessionForTheSweep(context);
  const shop = await shopFor(context, `issued-new-${Date.now().toString(36)}`);
  await page.goto(`${A}/sales_order/new`);
  await pickBar(page, shop);
  await typeBoxes(page, shop, 3);
  await hook(await orderPanel(page), 'sales-order-deliver').click();

  const { before, seen } = await issue(page, deliverWindow(page));
  expect(before).toContain(shop.bar.name);
  expect(seen).toEqual([before]);
  await context.close();
});

test(`a pending order issued from its row closes with its customer, its number and its total, at ${DESK.label}`, async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: DESK.width, height: DESK.height }, '/sales_order/orders');
  const shop = await shopFor(context, `issued-row-${Date.now().toString(36)}`);
  const order = await made<{ id: string; number: string }>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: shop.beer.id, boxes: 2 }] });
  await ordersOfTheBar(page, shop, 1);
  await rowAction(page, 'sales-order-orders', order.id, 'deliver');

  const { before, seen } = await issue(page, deliverWindow(page));
  expect(before).toContain(`${shop.bar.name} · ${order.number}`);
  expect(seen).toEqual([before]);
  await context.close();
});
