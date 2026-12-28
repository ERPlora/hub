// «Entregar y facturar» of a pending order from its row in «Pedidos», on a tablet (834 wide), as the owner of `a`, in
// Spanish: two boxes of pork loin weighed at 9,12 kg and the window closed, which asks nothing. Opened again from the
// row, «Pesar» comes with those 9,12 kg, and the invoice goes by them. Every row carries the run's tag; the orders and
// the invoices go away after the file.
// flow: SALES_ORDER-F07 SALES_ORDER-F06
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { deliverWindow, hook, invoicingOrders, made, ordersOfTheBar, savedOrderOf, shopFor } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

invoicingOrders();

const [, TABLET] = THREE_SIZES;

test(`the kilos weighed from the row of «Pedidos» are there when its delivery opens again, at ${TABLET.label}`, async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, { width: TABLET.width, height: TABLET.height }, '/sales_order/orders');
  const shop = await shopFor(context, `row-weigh-${Date.now().toString(36)}`);
  const order = await made<{ id: string }>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: shop.loin.id, boxes: 2 }] });
  await ordersOfTheBar(page, shop, 1);
  const kilos = () => hook(deliverWindow(page), `sales-order-weigh-${shop.loin.id}-kilos`).locator('input');

  await rowAction(page, 'sales-order-orders', order.id, 'deliver');
  await kilos().fill('9,12');
  await page.keyboard.press('Escape');
  await expect(deliverWindow(page)).toHaveCount(0);

  await rowAction(page, 'sales-order-orders', order.id, 'deliver');
  await expect(kilos()).toHaveValue('9,12');
  await hook(deliverWindow(page), 'sales-order-deliver-modal-submit').click();
  await deliverWindow(page).getByRole('button', { name: 'Efectivo' }).click();
  await hook(deliverWindow(page), 'sales-order-deliver-modal-submit').click();
  await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();

  const saved = await savedOrderOf<{ invoice_id: string }>(context, shop.bar.name);
  const invoice = await api<{ lines: { quantity: string }[] }>(context, A, 'GET', `/invoice/invoices/detail?invoice_id=${saved.invoice_id}`);
  expect(invoice.data.lines.map((line) => line.quantity)).toEqual(['9.120']);
  await context.close();
});
