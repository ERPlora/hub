// What the specs of Sales orders set up in business `a` through the Hub's API, as a distributor would: Sales orders on,
// a hospitality group with its price list without VAT, a bar in it with its tax ID and its address, a lager sold by the
// case and a pork loin sold by weight in cases of about 5 kg. Everything carries the run's tag and the «e2e» prefix, so
// `cleanSalesOrders` takes it away again with the invoices the run issued. And where the specs find what is on screen.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory } from './inventory-helpers';
import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { cleanUp as cleanTaxes } from './tax-helpers';

export interface Shop {
  tag: string;
  bar: { id: string; name: string };
  beer: { id: string; name: string };
  loin: { id: string; name: string };
  /** The bar's group's price list. */
  priceList: { id: string };
}

/** What the Hub's API answers to a POST that makes or changes something of the run; the spec fails when it refuses. */
export async function made<T extends { id: string }>(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect([200, 201], `${path}: ${answer.status} ${JSON.stringify(answer.data)}`).toContain(answer.status);
  return answer.data;
}

/** A distributor's shop in `a` for this run, tagged with `tag`. */
export async function shopFor(context: BrowserContext, tag: string): Promise<Shop> {
  await turnOn(context, A, 'sales_order');
  const group = await made(context, '/customer/groups', { name: `e2e Hostelería ${tag}` });
  const list = await made(context, '/pricing/price_lists', {
    code: `E2E-${tag}`.toUpperCase().slice(0, 30),
    name: `e2e Tarifa ${tag}`,
    customer_group_id: group.id,
    tax_included: false,
  });
  const beer = await made<{ id: string; name: string }>(context, '/inventory/products', {
    name: `e2e Cerveza rubia caja 24 × 33 cl ${tag}`,
    sku: `E2E-SO-${tag}-CER`.toUpperCase(),
    price: 2033,
    tax_category_key: 'product.generic',
    initial_stock: '140',
  });
  const loin = await made<{ id: string; name: string }>(context, '/inventory/products', {
    name: `e2e Lomo de cerdo caja ${tag}`,
    sku: `E2E-SO-${tag}-LOM`.toUpperCase(),
    price: 891,
    unit: 'kg',
    box_weight: '5',
    tax_category_key: 'product.reduced',
    initial_stock: '160',
  });
  await made(context, '/pricing/price_items', { price_list_id: list.id, product_id: beer.id, price: 1596 });
  const bar = await made<{ id: string; name: string }>(context, '/customer/customers', {
    name: `e2e Bar La Plaza ${tag}`,
    tax_id: 'B46123451',
    address: 'Plaza Mayor 1',
    city: 'Valencia',
    postal_code: '46001',
  });
  await made(context, '/customer/customers/set_groups', { id: bar.id, group_ids: [group.id] });
  return { tag, bar, beer, loin, priceList: { id: list.id } };
}

/** What `scope` (the page on screen, a panel or a window) marks with the `data-testid` `id`. */
export const hook = (scope: Page | Locator, id: string): Locator =>
  ('goto' in scope ? shown(scope) : scope).locator(`[data-testid="${id}"]`);

/** «Entregar y facturar» while it is open. */
export const deliverWindow = (page: Page): Locator => page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');

/** The order beside the products on a wide screen, or in the window «Revisar pedido» opens on a narrow one. */
export async function orderPanel(page: Page): Promise<Locator> {
  const review = hook(page, 'sales-order-review');
  if (await review.isVisible()) {
    await review.click();
    const window = page.locator('ion-modal[data-testid=sales-order-panel-window]:not(.overlay-hidden)');
    await expect(window).toBeVisible();
    return window;
  }
  return shown(page).locator('.take-layout__aside');
}

/** `customer` chosen from the customers: their order is being taken. */
export async function pickCustomer(page: Page, customer: { name: string }): Promise<void> {
  await hook(page, 'sales-order-customers-search').locator('input').fill(customer.name);
  const row = shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: customer.name });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(hook(page, 'sales-order-customer-name')).toHaveText(customer.name);
}

/** The shop's bar chosen from the customers, and its catalog open. */
export async function pickBar(page: Page, shop: Shop): Promise<void> {
  await pickCustomer(page, shop.bar);
  await hook(page, 'sales-order-products-tabs').locator('ion-segment-button', { hasText: 'Catálogo' }).click();
}

/** Types `boxes` of the product `id` in its row of the catalog: what the row then says of its price and its amount. */
export async function typeBoxesOf(page: Page, id: string, boxes: number): Promise<{ price: Locator; amount: Locator }> {
  const field = hook(page, `sales-order-product-${id}-quantity-field`);
  await field.fill(String(boxes));
  await field.press('Enter');
  const row = hook(page, `sales-order-product-${id}`);
  return { price: row.locator('.product-rows__price'), amount: hook(page, `sales-order-product-${id}-amount`) };
}

/** Types `boxes` of the lager in its row of the catalog: what the row then says of its price and its amount. */
export async function typeBoxes(page: Page, shop: Shop, boxes: number): Promise<{ price: Locator; amount: Locator }> {
  return typeBoxesOf(page, shop.beer.id, boxes);
}

/** The window of the order `id`, opened from its row of the list of orders, where it is the only one of the customer `name`. */
export async function viewOnlyOrder(page: Page, name: string, id: string): Promise<Locator> {
  await page.goto(`${A}/sales_order/orders`);
  await hook(page, 'sales-order-orders-search').locator('input').fill(name);
  await expect(shown(page).locator('[data-testid=sales-order-orders-row]')).toHaveCount(1);
  await rowAction(page, 'sales-order-orders', id, 'view');
  return page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden)');
}

/** The run's own products, found by its tag, whatever earlier runs left in the catalog. */
export async function searchTheRun(page: Page, shop: Shop): Promise<void> {
  await hook(page, 'sales-order-products-tabs').locator('[title="Buscar en todo"]').click();
  await hook(page, 'sales-order-product-search').locator('input').fill(shop.tag);
}

/** A customer of `a` in no group, priced at the catalog's prices, tagged with `tag`. */
export async function customerWithoutGroup(context: BrowserContext, tag: string): Promise<{ id: string; name: string }> {
  return made(context, '/customer/customers', { name: `e2e Bar del Puerto ${tag}` });
}

/** The screen of `flow`, settled and without sideways scroll, as its capture. */
export async function snapOrder(page: Page, flow: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), `${flow}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-${flow}`);
}

/** What the specs read of an order the API gives. */
export interface SavedOrder {
  base_amount: number;
  lines: { boxes: number; unit_price: number; discount: string; rule: string; amount: number }[];
}

/** The one order of the customer called `name`, as the API gives it. */
export async function savedOrderOf<T = SavedOrder>(context: BrowserContext, name: string): Promise<T> {
  const listed = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/sales_order/orders?search=${encodeURIComponent(name)}`);
  expect(listed.data.rows, JSON.stringify(listed.data)).toHaveLength(1);
  return (await api<T>(context, A, 'GET', `/sales_order/orders/detail?id=${listed.data.rows[0].id}`)).data;
}

/** The orders of the shop's bar in Orders, searched by its name: `count` of them. */
export async function ordersOfTheBar(page: Page, shop: Shop, count: number): Promise<void> {
  await page.goto(`${A}/sales_order/orders`);
  await hook(page, 'sales-order-orders-search').locator('input').fill(shop.bar.name);
  await expect(shown(page).locator('[data-testid=sales-order-orders-row]')).toHaveCount(count);
}

/** A file whose orders are invoiced: the business ready to issue invoices before them, the run's orders and invoices
 *  gone after them. */
export function invoicingOrders(): void {
  test.beforeAll(async ({ browser }) => {
    await (await readyToInvoice(browser)).close();
  });
  test.afterAll(() => {
    cleanSalesOrders();
    cleanInvoices();
  });
}

/** A file that sells products of a tax category of its own: the products and the category gone after it, once its
 *  orders and invoices are (Playwright runs the `afterAll` hooks in the order they were declared). Taxes' cleanup drops
 *  every `e2e.` category, and Postgres refuses to drop one that a product left behind still carries. */
export function ownTaxCategories(): void {
  test.afterAll(() => {
    cleanInventory();
    cleanTaxes();
  });
}

/** The orders of the run's customers, gone: their lines first. */
export function cleanSalesOrders(): void {
  psql(
    [
      "delete from sales_order_salesorderline where order_id in (select id from sales_order_salesorder where customer_name like 'e2e%')",
      "delete from sales_order_salesorder where customer_name like 'e2e%'",
    ].join('; '),
  );
}
