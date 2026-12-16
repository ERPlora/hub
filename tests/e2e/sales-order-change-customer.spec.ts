// Changing the customer of an order being taken, in the three viewports (390, 834 and 1440 wide), as the owner of `a`, in
// Spanish: from a bar with its group's price list to one without, and back. Each line takes the new customer's price,
// the one its row in the catalog shows, and what the order says on screen (the line and the total without VAT) is what
// is saved, also in a pending order opened to change after a price went up; prices that could not be read say so, with
// «Reintentar», and hold the order until they are. Every row carries the run's tag; the orders go away after the file.
// flow: SALES_ORDER-F01 SALES_ORDER-F02 SALES_ORDER-F05 SALES_ORDER-F10
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, customerWithoutGroup, hook, orderPanel, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { settled } from './still';
import { toastSaying } from './toast-helpers';

interface Customer {
  id: string;
  name: string;
}

interface Saved {
  id: string;
  base_amount: number;
  lines: { product_id: string; amount: number }[];
}

test.afterAll(() => {
  cleanSalesOrders();
});

const euros = (cents: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(cents / 100);
const plain = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

async function pick(page: Page, customer: Customer): Promise<void> {
  await hook(page, 'sales-order-customers-search').locator('input').fill(customer.name);
  const row = shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: customer.name });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(hook(page, 'sales-order-customer-name')).toHaveText(customer.name);
}

async function catalogRow(page: Page, productId: string): Promise<Locator> {
  await hook(page, 'sales-order-products-tabs').locator('ion-segment-button', { hasText: 'Catálogo' }).click();
  const row = hook(page, `sales-order-product-${productId}`);
  await expect(row).toBeVisible();
  return row;
}

/** The price the row of the catalog says for the customer on screen, once the business's currency has loaded. */
async function rowPriceOf(page: Page, productId: string): Promise<string> {
  const price = (await catalogRow(page, productId)).locator('.product-rows__price');
  await expect(price).toContainText('€');
  return plain(await price.textContent());
}

async function snap(page: Page, flow: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), `${flow}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-${flow}`);
}

/** Puts down three boxes of `productId` for `first` and changes the customer to `then`: the price the row of the catalog
 *  shows for `then`, and the order with its line. */
async function changeCustomer(page: Page, productId: string, first: Customer, then: Customer) {
  await page.goto(`${A}/sales_order/new`);
  await pick(page, first);
  await catalogRow(page, productId);
  for (let box = 0; box < 3; box++) await hook(page, `sales-order-product-${productId}-quantity-plus`).click();
  await hook(page, 'sales-order-change-customer').click();
  await pick(page, then);
  const rowPrice = await rowPriceOf(page, productId);
  const panel = await orderPanel(page);
  return { rowPrice, panel, line: hook(panel, `sales-order-line-${productId}`) };
}

async function savedOrder(context: BrowserContext, customer: Customer): Promise<Saved> {
  const listed = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/sales_order/orders?search=${encodeURIComponent(customer.name)}`);
  expect(listed.data.rows, JSON.stringify(listed.data)).toHaveLength(1);
  return (await api<Saved>(context, A, 'GET', `/sales_order/orders/detail?id=${listed.data.rows[0].id}`)).data;
}

/** Saves the order on screen: what its line and its total said is what was saved for `customer`. The line's amount. */
async function savedAsShown(page: Page, context: BrowserContext, panel: Locator, line: Locator, customer: Customer, said: RegExp) {
  const lineAmount = plain(await line.locator('.order-lines__amount').textContent());
  const subtotal = hook(panel, 'sales-order-breakdown-row').filter({ hasText: 'Total sin IVA' }).locator('dd');
  const withoutVat = plain(await subtotal.textContent());

  await hook(panel, 'sales-order-save').click();
  await expect(toastSaying(page, said)).toBeVisible();
  const saved = await savedOrder(context, customer);
  expect([lineAmount, withoutVat]).toEqual([plain(euros(saved.lines[0].amount)), plain(euros(saved.base_amount))]);
  return lineAmount;
}

/** What the line and the total said on screen after changing the customer is what was saved, at the price the row of
 *  the catalog shows for `then`. */
async function changeAndSave(page: Page, context: BrowserContext, productId: string, first: Customer, then: Customer, flow: string) {
  const { rowPrice, panel, line } = await changeCustomer(page, productId, first, then);
  await expect(line.locator('.order-lines__meta')).toHaveText(rowPrice);
  await snap(page, flow);
  await savedAsShown(page, context, panel, line, then, /Pedido P-\d{4}-\d{4} guardado/);
}

/** The pending order of `customer`, opened to change after its product's price went up: its line says today's price, the
 *  one its row of the catalog shows, and that is what is saved. */
async function changeAtTodaysPrice(page: Page, context: BrowserContext, productId: string, customer: Customer, flow: string) {
  const pending = await savedOrder(context, customer);
  const dearer = await api(context, A, 'POST', '/inventory/products/update', { id: productId, price: 2420 });
  expect(dearer.status, JSON.stringify(dearer.data)).toBe(200);

  await page.goto(`${A}/sales_order/new?change=${pending.id}`);
  const rowPrice = await rowPriceOf(page, productId);
  const panel = await orderPanel(page);
  const line = hook(panel, `sales-order-line-${productId}`);
  await expect(line.locator('.order-lines__meta')).toHaveText(rowPrice);
  await snap(page, flow);
  const lineAmount = await savedAsShown(page, context, panel, line, customer, /Pedido P-\d{4}-\d{4} actualizado/);
  expect(lineAmount).not.toBe(plain(euros(pending.lines[0].amount)));
}

/** The prices for `then` fail once: the order says so with «Reintentar» and cannot be saved until they are read. */
async function failAndRetry(page: Page, productId: string, first: Customer, then: Customer, flow: string) {
  const prices = '**/api/sales_order/prices**';
  await page.route(prices, (route) => route.fulfill({ status: 500, json: { error: { code: 'server_error', message: 'Sin conexión' } } }));
  const { rowPrice, panel, line } = await changeCustomer(page, productId, first, then);
  await expect(hook(panel, 'sales-order-prices-failed')).toContainText('No se pudieron cargar los precios de este cliente');
  await expect(hook(panel, 'sales-order-save')).toHaveJSProperty('disabled', true);
  await snap(page, flow);

  await page.unroute(prices);
  await hook(panel, 'sales-order-prices-retry').click();
  await expect(line.locator('.order-lines__meta')).toHaveText(rowPrice);
  await expect(hook(panel, 'sales-order-prices-failed')).toHaveCount(0);
  await expect(hook(panel, 'sales-order-save')).toHaveJSProperty('disabled', false);
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`the lines take the new customer's price when the customer changes, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const tag = `${width}-${Date.now().toString(36)}`;
    const shop = await shopFor(context, tag);
    const port = await customerWithoutGroup(context, tag);
    await test.step('from a customer with a price list to one without', () =>
      changeAndSave(page, context, shop.beer.id, shop.bar, port, `F02-change-customer-to-catalog-${width}`));
    await test.step('a pending order opened to change says today’s price, the one it is saved with', () =>
      changeAtTodaysPrice(page, context, shop.beer.id, port, `F10-change-at-todays-price-${width}`));
    const other = await customerWithoutGroup(context, `2-${tag}`);
    await test.step('from a customer without a price list to one with it', () =>
      changeAndSave(page, context, shop.beer.id, other, shop.bar, `F02-change-customer-to-price-list-${width}`));
    await test.step('prices that could not be read say so and hold the order until they are', () =>
      failAndRetry(page, shop.beer.id, shop.bar, other, `F02-change-customer-prices-failed-${width}`));
    await context.close();
  });
}
