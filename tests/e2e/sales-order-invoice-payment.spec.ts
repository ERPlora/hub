// An order delivered on credit says how its invoice stands in Invoicing today, in its own window, as the owner of `a`, in
// Spanish, at the fleet's three sizes: «Cobrada» once Invoicing has it paid and «Cancelada» once it is rectified whole,
// never the due date it had when it was delivered. The orders and their invoices go away after the file.
// flow: SALES_ORDER-F09 INVOICE-F19 INVOICE-F08
import { expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, issuedIds, readyToInvoice, snapshotSeries } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, horizontalOverflow } from './page-on-view';
import { cleanSalesOrders, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { settled } from './still';

interface Delivered {
  id: string;
  number: string;
  invoice_id: string;
}

test.beforeAll(async ({ browser }) => {
  snapshotSeries();
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  cleanSalesOrders();
  cleanInvoices();
});

test('an order on credit says its invoice is paid or cancelled as Invoicing has it today', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/sales_order/orders');
  await saveSessionForTheSweep(context);
  const shop = await shopFor(context, `pay-${Date.now().toString(36)}`);
  async function onCredit(): Promise<Delivered> {
    const body = { customer_id: shop.bar.id, lines: [{ product_id: shop.beer.id, boxes: 2 }], payment: 'credit', days: 30 };
    const done = await api<Delivered>(context, A, 'POST', '/sales_order/orders/deliver', body);
    expect(done.status, JSON.stringify(done.data)).toBe(200);
    issuedIds.add(done.data.invoice_id);
    return done.data;
  }
  const paid = await onCredit();
  const rectified = await onCredit();
  const marked = await api(context, A, 'POST', '/invoice/invoices/mark_paid', { invoice_id: paid.invoice_id });
  expect(marked.status, JSON.stringify(marked.data)).toBeLessThan(300);
  const rectifying = await api<{ invoice: { id: string } }>(context, A, 'POST', '/invoice/invoices/rectify', { invoice_id: rectified.invoice_id, reason: 'e2e' });
  expect(rectifying.status, JSON.stringify(rectifying.data)).toBeLessThan(300);
  issuedIds.add(rectifying.data.invoice.id);

  const meta = page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden) [data-testid=sales-order-view-meta]');
  const payment = meta.locator('div').filter({ has: page.locator('dt', { hasText: /^Cobro$/ }) }).locator('dd');
  for (const [order, said, name] of [[paid, 'Cobrada', 'paid'], [rectified, 'Cancelada', 'cancelled']] as const) {
    for (const { width, height } of FLEET_SIZES) {
      await test.step(`${name} at ${width}`, async () => {
        await page.setViewportSize({ width, height });
        await openWhenFree(page, `${A}/sales_order/orders?open=${order.id}&modal=record`);
        await expect(meta).toContainText('Factura');
        await expect(payment).toHaveText(said);
        await settled(page);
        expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
        await capture(page, `sales-order-payment-${name}-${width}x${height}`);
      });
    }
  }
  await context.close();
});
