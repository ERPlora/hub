// «Deliver and invoice» of one order after another one could not be invoiced, in the three viewports (390, 834 and 1440
// wide), as the owner of `a`, in Spanish: the bar has two pending orders and the product of the first one was deleted in
// Inventory after it was taken. Delivering the first from Orders says why it cannot be invoiced; closing it and opening
// «Deliver and invoice» of the second shows its window without that notice, and its invoice is issued. Every row carries
// the run's tag; the orders and the invoices go away after the file.
// flow: SALES_ORDER-F06
import { expect, test } from '@playwright/test';

import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, made, shopFor, snapOrder } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  cleanSalesOrders();
  cleanInvoices();
});

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`the delivery of another order opens without the notice of the one that could not be invoiced, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/orders');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `fresh-${width}-${Date.now().toString(36)}`);
    const gone = await made<{ id: string; name: string }>(context, '/inventory/products', {
      name: `e2e Se borra ${shop.tag}`,
      sku: `E2E-SO-${shop.tag}-BOR`.toUpperCase(),
      price: 900,
      tax_category_key: 'product.generic',
      initial_stock: '40',
    });
    const first = await made<{ id: string }>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: gone.id, boxes: 1 }] });
    const second = await made<{ id: string }>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: shop.beer.id, boxes: 2 }] });
    await made(context, '/inventory/products/delete', { id: gone.id });
    await page.goto(`${A}/sales_order/orders`);
    await hook(page, 'sales-order-orders-search').locator('input').fill(shop.bar.name);
    await expect(shown(page).locator('[data-testid=sales-order-orders-row]')).toHaveCount(2);

    const dialog = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
    await rowAction(page, 'sales-order-orders', first.id, 'deliver');
    await hook(dialog, 'sales-order-deliver-modal-submit').click();
    await expect(hook(dialog, 'sales-order-deliver-modal-error')).toContainText(`«${gone.name}» ya no se vende: quítalo del pedido.`);
    await hook(dialog, 'sales-order-deliver-modal-close').click();
    await expect(dialog).toHaveCount(0);

    await rowAction(page, 'sales-order-orders', second.id, 'deliver');
    await expect(hook(dialog, 'sales-order-deliver-who')).toContainText(shop.bar.name);
    await expect(hook(dialog, 'sales-order-deliver-modal-error')).toHaveCount(0);
    await snapOrder(page, `F06-fresh-window-${width}`);
    await hook(dialog, 'sales-order-deliver-modal-submit').click();
    await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();
    await context.close();
  });
}
