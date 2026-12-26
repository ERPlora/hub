// What was written with a tax category Taxes then deactivates, in Chrome and in the three sizes, as the owner of `a`, in
// Spanish: the question before deactivating it says that its quotes and orders cannot be invoiced; a draft quote with an
// item of it is not saved, an accepted one is not turned into an invoice and a pending order is not delivered, and each
// names the item and the category and says how to go on. Typing the item's rate again saves the draft, and restoring the
// category issues the invoice. Every row carries the run's tag; what the run makes is deleted after it.
// flow: TAX-F21 INVOICE-F35 INVOICE-F36 SALES_ORDER-F06
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanInventory } from './inventory-helpers';
import { cleanInvoices, deleteQuotes, issueSheet, readyToInvoice } from './invoice-helpers';
import { whileSignedInSpanish } from './login';
import { FLEET_SIZES, horizontalOverflow, scrolledTo, shown } from './page-on-view';
import { cleanSalesOrders, hook, made, shopFor } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { post } from './signed-in';
import { A } from './stack';
import { cleanUp as cleanTaxes, searchFor } from './tax-helpers';

const RUN = Date.now().toString(36);
const CUSTOMER = `e2e Alquileres ${RUN}`;
const DEACTIVATED = '«Sala grande» no se puede vender: su categoría fiscal «Alquiler» está desactivada. Reactívala en Impuestos › Categorías.';
const RETYPE = 'También puedes volver a escribir el % de impuesto de la partida.';

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`);
  cleanSalesOrders();
  cleanInvoices();
  cleanInventory();
  cleanTaxes();
});

/** A category «Alquiler» of the run's own at 21 %. */
async function rental(context: BrowserContext, suffix: string): Promise<string> {
  const key = `e2e.rental_${RUN}_${suffix}`;
  await made(context, '/tax/categories', { key, name: 'Alquiler' });
  await made(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '21', valid_from: '2020-01-01' });
  return key;
}

const switched = (context: BrowserContext, key: string, action: 'activate' | 'deactivate') =>
  post(context, `/tax/categories/${action}`, { tax_category_key: key });

async function quoteOf(context: BrowserContext, key: string): Promise<string> {
  const lines = [{ description: 'Sala grande', quantity: '1', unit_price: 10000, tax_category_key: key }];
  return (await made(context, '/invoice/quotes', { customer_name: CUSTOMER, lines })).id;
}

async function snap(page: Page, name: string, target: Locator): Promise<void> {
  await scrolledTo(target);
  expect(await horizontalOverflow(page), `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, name);
}

for (const size of FLEET_SIZES) {
  const at = `${size.width}x${size.height}`;

  test(`INVOICE-F36: a draft quote says its item's category is deactivated, and its rate typed again saves it, at ${at}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/invoice/quotes', async (page, context) => {
      const key = await rental(context, `d${size.width}`);
      const id = await quoteOf(context, key);
      await switched(context, key, 'deactivate');
      await page.goto(`${A}/invoice/quotes/${id}`);
      const sheet = shown(page);
      await sheet.locator('[data-testid=sheet-customer-name]').fill(`${CUSTOMER} SL`);
      await sheet.locator('[data-testid=quote-sheet-save]').click();

      const reason = sheet.locator('[data-testid=sheet-row-1-error]');
      await expect(reason).toHaveText(`${DEACTIVATED} ${RETYPE}`);
      await expect(sheet.locator('[data-testid=quote-sheet-failure]')).toContainText(DEACTIVATED);
      await snap(page, `invoice-quote-category-off-${at}`, reason);

      const rate = sheet.locator('[data-testid=sheet-row-1-rate]');
      await rate.fill('');
      await rate.fill('21');
      await expect(reason).toBeHidden();
      await sheet.locator('[data-testid=quote-sheet-save]').click();
      await expect(sheet.locator('[data-testid=quote-sheet-failure]')).toBeHidden();
      await page.reload();
      await expect(shown(page).locator('[data-testid=sheet-customer-name]')).toHaveValue(`${CUSTOMER} SL`);
    });
  });

  test(`INVOICE-F35: an accepted quote says which category to restore, and restored it is invoiced, at ${at}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/invoice/quotes', async (page, context) => {
      const key = await rental(context, `a${size.width}`);
      const id = await quoteOf(context, key);
      await post(context, '/invoice/quotes/accept', { quote_id: id });
      await switched(context, key, 'deactivate');
      await page.goto(`${A}/invoice/quotes/${id}/invoice`);
      const sheet = shown(page);
      await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('B12345674');
      await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Luna 3');
      await sheet.locator('[data-testid=invoice-sheet-issue]').click();

      const reason = sheet.locator('[data-testid=sheet-row-1-error]');
      await expect(reason).toHaveText(DEACTIVATED);
      await snap(page, `invoice-convert-category-off-${at}`, reason);

      await switched(context, key, 'activate');
      await issueSheet(page);
    });
  });

  test(`SALES_ORDER-F06: a pending order says which product and category stop its invoice, at ${at}`, async ({ browser }) => {
    test.setTimeout(240_000);
    await whileSignedInSpanish(browser, size, '/sales_order/orders', async (page, context) => {
      const shop = await shopFor(context, `off-${size.width}-${RUN}`);
      const key = await rental(context, `o${size.width}`);
      const room = await made(context, '/inventory/products', {
        name: 'Sala grande',
        sku: `E2E-SO-${shop.tag}-SAL`.toUpperCase(),
        price: 1000,
        tax_category_key: key,
        initial_stock: '40',
      });
      const order = await made(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: room.id, boxes: 2 }] });
      await switched(context, key, 'deactivate');
      await page.goto(`${A}/sales_order/orders`);
      await hook(page, 'sales-order-orders-search').locator('input').fill(shop.bar.name);
      await expect(shown(page).locator('[data-testid=sales-order-orders-row]')).toHaveCount(1);
      await rowAction(page, 'sales-order-orders', order.id, 'view');
      const view = page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden)');
      await hook(view, 'sales-order-view-deliver').click();

      const dialog = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
      await dialog.getByRole('button', { name: 'Efectivo' }).click();
      await hook(dialog, 'sales-order-deliver-modal-submit').click();
      const reason = dialog.getByText(DEACTIVATED);
      await expect(reason).toBeVisible();
      await snap(page, `sales-order-category-off-${at}`, reason);
    });
  });

  test(`TAX-F21: before deactivating it says its quotes and orders cannot be invoiced, at ${at}`, async ({ browser }) => {
    await whileSignedInSpanish(browser, size, '/tax/categories', async (page, context) => {
      const key = await rental(context, `t${size.width}`);
      await searchFor(page, 'categories', key);
      await rowAction(page, 'tax-categories', key, 'deactivate');
      const question = page.locator('ion-modal[data-testid=tax-category-deactivate]');
      const said = question.getByText('Los presupuestos y los pedidos que ya la lleven no se podrán facturar hasta que la reactives.');
      await expect(said).toBeVisible();
      await snap(page, `tax-category-deactivate-${at}`, said);
    });
  });
}
