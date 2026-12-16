// Changing the customer of an order being taken, in the three viewports (390, 834 and 1440 wide), as the owner of `a`, in
// Spanish: from a bar with its group's price list to one without, and back. Each line takes the new customer's price,
// the one its row in the catalog shows, and what the order says on screen (the line and the total without VAT) is what
// is saved; prices that could not be read say so, with «Reintentar», and hold the order until they are. Every row
// carries the run's tag; the orders go away after the file.
// flow: SALES_ORDER-F01 SALES_ORDER-F02 SALES_ORDER-F05
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, customerWithoutGroup, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { settled } from './still';
import { toastSaying } from './toast-helpers';

interface Customer {
  id: string;
  name: string;
}

interface Saved {
  base_amount: number;
  lines: { product_id: string; amount: number }[];
}

test.afterAll(() => {
  cleanSalesOrders();
});

const hook = (scope: Page | Locator, id: string): Locator =>
  ('goto' in scope ? shown(scope) : scope).locator(`[data-testid="${id}"]`);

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

/** The order beside the products on a wide screen, or in the window «Revisar pedido» opens on a narrow one. */
async function orderPanel(page: Page): Promise<Locator> {
  const review = hook(page, 'sales-order-review');
  if (await review.isVisible()) {
    await review.click();
    const window = page.locator('ion-modal[data-testid=sales-order-panel-window]:not(.overlay-hidden)');
    await expect(window).toBeVisible();
    return window;
  }
  return shown(page).locator('.take-layout__aside');
}

async function savedOrder(context: BrowserContext, customer: Customer): Promise<Saved> {
  const listed = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/sales_order/orders?search=${encodeURIComponent(customer.name)}`);
  expect(listed.data.rows, JSON.stringify(listed.data)).toHaveLength(1);
  return (await api<Saved>(context, A, 'GET', `/sales_order/orders/detail?id=${listed.data.rows[0].id}`)).data;
}

/** Takes three boxes of `productId` for `first`, changes the customer to `then` and saves: what the line and the total
 *  said on screen is what was saved, at the price the row of the catalog shows for `then`. */
async function changeAndSave(page: Page, context: BrowserContext, productId: string, first: Customer, then: Customer, flow: string) {
  await page.goto(`${A}/sales_order/new`);
  await pick(page, first);
  await catalogRow(page, productId);
  for (let box = 0; box < 3; box++) await hook(page, `sales-order-product-${productId}-quantity-plus`).click();

  await hook(page, 'sales-order-change-customer').click();
  await pick(page, then);
  const rowPrice = plain(await (await catalogRow(page, productId)).locator('.product-rows__price').textContent());

  const panel = await orderPanel(page);
  const line = hook(panel, `sales-order-line-${productId}`);
  await expect(line.locator('.order-lines__meta')).toHaveText(rowPrice);
  await settled(page);
  expect(await horizontalOverflow(page), `${flow}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-${flow}`);
  const lineAmount = plain(await line.locator('.order-lines__amount').textContent());
  const subtotal = hook(panel, 'sales-order-breakdown-row').filter({ hasText: 'Total sin IVA' }).locator('dd');
  const withoutVat = plain(await subtotal.textContent());

  await hook(panel, 'sales-order-save').click();
  await expect(toastSaying(page, /Pedido P-\d{4}-\d{4} guardado/)).toBeVisible();
  const saved = await savedOrder(context, then);
  expect([lineAmount, withoutVat]).toEqual([plain(euros(saved.lines[0].amount)), plain(euros(saved.base_amount))]);
}

/** The prices for `then` fail once: the order says so with «Reintentar» and cannot be saved until they are read. */
async function failAndRetry(page: Page, productId: string, first: Customer, then: Customer, flow: string) {
  await page.goto(`${A}/sales_order/new`);
  await pick(page, first);
  await catalogRow(page, productId);
  await hook(page, `sales-order-product-${productId}-quantity-plus`).click();
  const prices = '**/api/sales_order/prices**';
  await page.route(prices, (route) => route.fulfill({ status: 500, json: { error: { code: 'server_error', message: 'Sin conexión' } } }));

  await hook(page, 'sales-order-change-customer').click();
  await pick(page, then);
  const rowPrice = plain(await (await catalogRow(page, productId)).locator('.product-rows__price').textContent());
  const panel = await orderPanel(page);
  await expect(hook(panel, 'sales-order-prices-failed')).toContainText('No se pudieron cargar los precios de este cliente');
  await expect(hook(panel, 'sales-order-save')).toHaveJSProperty('disabled', true);
  await settled(page);
  expect(await horizontalOverflow(page), `${flow}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-${flow}`);

  await page.unroute(prices);
  await hook(panel, 'sales-order-prices-retry').click();
  await expect(hook(panel, `sales-order-line-${productId}`).locator('.order-lines__meta')).toHaveText(rowPrice);
  await expect(hook(panel, 'sales-order-prices-failed')).toHaveCount(0);
  await expect(hook(panel, 'sales-order-save')).toHaveJSProperty('disabled', false);
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`the lines take the new customer's price when the customer changes, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    const tag = `${width}-${Date.now().toString(36)}`;
    const shop = await shopFor(context, tag);
    const port = await customerWithoutGroup(context, tag);
    await test.step('from a customer with a price list to one without', () =>
      changeAndSave(page, context, shop.beer.id, shop.bar, port, `F02-change-customer-to-catalog-${width}`));
    const other = await customerWithoutGroup(context, `2-${tag}`);
    await test.step('from a customer without a price list to one with it', () =>
      changeAndSave(page, context, shop.beer.id, other, shop.bar, `F02-change-customer-to-price-list-${width}`));
    await test.step('prices that could not be read say so and hold the order until they are', () =>
      failAndRetry(page, shop.beer.id, shop.bar, other, `F02-change-customer-prices-failed-${width}`));
    await context.close();
  });
}
