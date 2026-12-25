// A pending order whose VAT changed in Taxes since it was taken, in the three viewports (390, 834 and 1440 wide), as the
// owner of `a`, in Spanish: the run's own tax category goes from 21 % to 10 % from today, so the order's window and its
// «Deliver and invoice» say that the VAT changed and show today's total, and the invoice comes out for that total. Every
// row carries the run's tag; the orders and the invoices go away after the file.
// flow: SALES_ORDER-F06 SALES_ORDER-F09
import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, type Shop, shopFor, snapOrder } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const CHANGED = 'El IVA ha cambiado desde que se tomó el pedido: el total es el de hoy, el que tendrá su factura.';

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  cleanSalesOrders();
  cleanInvoices();
});

async function made<T>(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect([200, 201], `${path}: ${answer.status} ${JSON.stringify(answer.data)}`).toContain(answer.status);
  return answer.data;
}

/** The business's day `days` from today (YYYY-MM-DD), on the zone of the specs, the business's. */
function day(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toLocaleDateString('sv-SE');
}

/** An order of two boxes at 10,00 € without VAT (the bar's price list) of a tax category of the run at 21 %, taken before
 *  its rule goes to 10 % from today. */
async function orderBeforeTheVatChanges(context: BrowserContext, shop: Shop): Promise<{ id: string; number: string }> {
  const key = `e2e.vat_${shop.tag.replace(/[^a-z0-9]/g, '_')}`;
  await made(context, '/tax/categories', { key, name: `e2e IVA ${shop.tag}` });
  const rule = await made<{ id: string }>(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '21', valid_from: '2020-01-01' });
  const paper = await made<{ id: string }>(context, '/inventory/products', {
    name: `e2e Papel ${shop.tag}`,
    sku: `E2E-SO-${shop.tag}-PAP`.toUpperCase(),
    price: 1000,
    tax_category_key: key,
    initial_stock: '40',
  });
  await made(context, '/pricing/price_items', { price_list_id: shop.priceList.id, product_id: paper.id, price: 1000 });
  const order = await made<{ id: string; number: string; total_amount: number }>(context, '/sales_order/orders', {
    customer_id: shop.bar.id,
    lines: [{ product_id: paper.id, boxes: 2 }],
  });
  expect(order.total_amount).toBe(2420);
  await made(context, '/tax/rules/end', { id: rule.id, valid_to: day(-1) });
  await made(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '10', valid_from: day(0) });
  return order;
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`an order whose VAT changed says so and is invoiced at today's total, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/orders');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `vat-${width}-${Date.now().toString(36)}`);
    const order = await orderBeforeTheVatChanges(context, shop);
    await page.goto(`${A}/sales_order/orders`);
    await hook(page, 'sales-order-orders-search').locator('input').fill(shop.bar.name);
    await expect(shown(page).locator('[data-testid=sales-order-orders-row]')).toHaveCount(1);

    await rowAction(page, 'sales-order-orders', order.id, 'view');
    const view = page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden)');
    await expect(hook(view, 'sales-order-view-tax-changed')).toHaveText(CHANGED);
    await expect(view).toContainText('22,00 €');
    await snapOrder(page, `F09-vat-changed-${width}`);
    await hook(view, 'sales-order-view-deliver').click();

    const dialog = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
    await expect(hook(dialog, 'sales-order-deliver-tax-changed')).toHaveText(CHANGED);
    await expect(hook(dialog, 'sales-order-deliver-who')).toContainText('22,00 €');
    await dialog.getByRole('button', { name: 'Efectivo' }).click();
    await snapOrder(page, `F06-vat-changed-${width}`);
    await hook(dialog, 'sales-order-deliver-modal-submit').click();
    await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();

    const done = await api<{ total_amount: number; invoice_id: string }>(context, A, 'GET', `/sales_order/orders/detail?id=${order.id}`);
    const invoice = await api<{ total_amount: number }>(context, A, 'GET', `/invoice/invoices/detail?invoice_id=${done.data.invoice_id}`);
    expect([done.data.total_amount, invoice.data.total_amount]).toEqual([2200, 2200]);
    await context.close();
  });
}
