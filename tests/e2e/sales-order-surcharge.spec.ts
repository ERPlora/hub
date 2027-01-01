// An order of a product with the equivalence surcharge, in the three viewports (390, 834 and 1440 wide), as the owner
// of `a`, in Spanish: the run's own tax category carries 21 % VAT and a 5,2 % surcharge, and twenty hinges at 2,37 €
// without VAT come to 47,40 €. The order on screen and the window of the invoiced order say «IVA 21 % 9,95 €» and
// «Recargo de equivalencia 5,2 % 2,46 €» in two rows, each to the cent as the invoice closes them, never a combined
// 26,2 % of 12,42 €; «Entregar y facturar» charges the 59,81 € the order said, and the invoice comes out for them. Every
// row carries the run's tag; the orders, the invoices, the hinges and their tax category go away after the file.
// flow: SALES_ORDER-F04 SALES_ORDER-F06 SALES_ORDER-F09
import { type BrowserContext, expect, type Locator, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import {
  hook,
  invoicingOrders,
  made,
  orderPanel,
  ownTaxCategories,
  pickBar,
  savedOrderOf,
  searchTheRun,
  type Shop,
  shopFor,
  snapOrder,
  typeBoxesOf,
  viewOnlyOrder,
} from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

invoicingOrders();
ownTaxCategories();

const TAXES = ['IVA 21 % 9,95 €', 'Recargo de equivalencia 5,2 % 2,46 €', 'Total 59,81 €'];

/** A hinge at 2,37 € without VAT in the bar's price list, of a tax category of the run at 21 % with a 5,2 % surcharge. */
async function hingeOf(context: BrowserContext, shop: Shop): Promise<{ id: string }> {
  const key = `e2e.re_${shop.tag.replace(/[^a-z0-9]/g, '_')}`;
  await made(context, '/tax/categories', { key, name: `e2e Recargo ${shop.tag}` });
  const vat = await made<{ id: string }>(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '21', valid_from: '2020-01-01' });
  await made(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '5.2', tax_type: 'surcharge', parent_id: vat.id, valid_from: '2020-01-01' });
  const hinge = await made<{ id: string }>(context, '/inventory/products', {
    name: `e2e Bisagra de acero ${shop.tag}`,
    sku: `E2E-SO-${shop.tag}-BIS`.toUpperCase(),
    price: 237,
    tax_category_key: key,
    initial_stock: '500',
  });
  await made(context, '/pricing/price_items', { price_list_id: shop.priceList.id, product_id: hinge.id, price: 237 });
  return hinge;
}

/** The last rows of the breakdown in `scope`: the VAT, the surcharge and the total. */
async function taxesOf(scope: Locator): Promise<string[]> {
  const rows = await hook(scope, 'sales-order-breakdown-row').allInnerTexts();
  return rows.map((row) => row.replace(/\s+/g, ' ').trim()).slice(-3);
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`an order with the equivalence surcharge says it apart from the VAT and is invoiced at its own total, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `re-${width}-${Date.now().toString(36)}`);
    const hinge = await hingeOf(context, shop);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);
    await searchTheRun(page, shop);
    const { amount } = await typeBoxesOf(page, hinge.id, 20);
    await expect(amount).toHaveText('47,40 €');

    const panel = await orderPanel(page);
    await expect.poll(() => taxesOf(panel)).toEqual(TAXES);
    await snapOrder(page, `F04-surcharge-${width}`);

    await hook(panel, 'sales-order-deliver').click();
    const dialog = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
    await expect(hook(dialog, 'sales-order-deliver-who')).toContainText('59,81 €');
    await dialog.getByRole('button', { name: 'Efectivo' }).click();
    await snapOrder(page, `F06-surcharge-${width}`);
    await hook(dialog, 'sales-order-deliver-modal-submit').click();
    await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();

    const order = await savedOrderOf<{ id: string; total_amount: number; invoice_id: string }>(context, shop.bar.name);
    const invoice = await api<{ total_amount: number }>(context, A, 'GET', `/invoice/invoices/detail?invoice_id=${order.invoice_id}`);
    expect([order.total_amount, invoice.data.total_amount]).toEqual([5981, 5981]);

    const view = await viewOnlyOrder(page, shop.bar.name, order.id);
    await expect.poll(() => taxesOf(view)).toEqual(TAXES);
    await snapOrder(page, `F09-surcharge-${width}`);
    await context.close();
  });
}
