// A sales rep's day with Sales orders in the three viewports (390, 834 and 1440 wide), as the owner of `a`, in Spanish:
// the customer chosen with what they owe, an order from the catalog with a line sold by weight and a discount, saved for
// later; the next one repeating the last order, weighed and invoiced in cash; then the list: an order seen, changed,
// repeated and cancelled. Each flow leaves its capture, named after the flow and the width, after checking that nothing
// scrolls sideways. Every row carries the run's tag; the orders and the invoices go away after the file.
// flow: SALES_ORDER-F01 SALES_ORDER-F02 SALES_ORDER-F03 SALES_ORDER-F04 SALES_ORDER-F05 SALES_ORDER-F06 SALES_ORDER-F07
// flow: SALES_ORDER-F08 SALES_ORDER-F09 SALES_ORDER-F10 SALES_ORDER-F11 SALES_ORDER-F12
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, type Shop, shopFor } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { toastSaying } from './toast-helpers';

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  cleanSalesOrders();
  cleanInvoices();
});

async function snap(page: Page, flow: string, width: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), `${flow} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-${flow}-${width}`);
}

/** What `scope` (the page on screen, a panel or a window) marks with the `data-testid` `id`. */
const hook = (scope: Page | Locator, id: string): Locator =>
  ('goto' in scope ? shown(scope) : scope).locator(`[data-testid="${id}"]`);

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

async function chooseCustomer(page: Page, shop: Shop): Promise<void> {
  await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
  const row = shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name });
  await expect(row).toHaveCount(1);
}

async function ordersOf(context: BrowserContext, shop: Shop): Promise<{ id: string; number: string; status: string }[]> {
  const listed = await api<{ rows: { id: string; number: string; status: string }[] }>(
    context,
    A,
    'GET',
    `/sales_order/orders?search=${encodeURIComponent(shop.bar.name)}`,
  );
  return listed.data.rows;
}

async function takeAndSave(page: Page, shop: Shop, width: string): Promise<void> {
  await page.goto(`${A}/sales_order/new`);
  await chooseCustomer(page, shop);
  await snap(page, 'F01', width);
  await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
  await hook(page, 'sales-order-see-catalog').click();
  for (let box = 0; box < 2; box++) await hook(page, `sales-order-product-${shop.beer.id}-quantity-plus`).click();
  await hook(page, `sales-order-product-${shop.loin.id}-quantity-plus`).click();
  await expect(hook(page, `sales-order-product-${shop.loin.id}-amount`)).toContainText('≈');
  await snap(page, 'F02', width);

  const panel = await orderPanel(page);
  await hook(panel, `sales-order-line-${shop.beer.id}-discount`).click();
  const discount = hook(panel, `sales-order-line-${shop.beer.id}-discount-field`);
  for (const typed of ['101', '5,555']) {
    await discount.locator('input').fill(typed);
    await expect(discount).toContainText('Escribe un descuento de 0 a 100, con dos decimales como mucho');
    await hook(panel, 'sales-order-save').click();
    await hook(panel, 'sales-order-deliver').click();
    await expect(discount.locator('input')).toBeFocused();
    await expect(page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)')).toHaveCount(0);
  }
  await capture(page, `sales-order-refused-discount-${width}`);
  expect(await ordersOf(page.context(), shop)).toEqual([]);
  await discount.locator('input').fill('5');
  await expect(hook(panel, 'sales-order-breakdown-estimate')).toBeVisible();
  await snap(page, 'F04', width);
  await hook(panel, 'sales-order-save').click();
  await expect(toastSaying(page, /Pedido P-\d{4}-\d{4} guardado/)).toBeVisible();
  await snap(page, 'F05', width);
}

async function repeatAndInvoice(page: Page, shop: Shop, width: string): Promise<void> {
  await chooseCustomer(page, shop);
  await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
  await hook(page, 'sales-order-repeat').click();
  await expect(toastSaying(page, 'con los precios de hoy')).toBeVisible();
  await snap(page, 'F03', width);

  const panel = await orderPanel(page);
  await hook(panel, 'sales-order-deliver').click();
  const dialog = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
  await hook(dialog, `sales-order-weigh-${shop.loin.id}-kilos`).locator('input').fill('5,2');
  await snap(page, 'F07', width);
  await hook(dialog, 'sales-order-deliver-modal-submit').click();
  await dialog.getByRole('button', { name: 'Efectivo' }).click();
  await snap(page, 'F06', width);
  await hook(dialog, 'sales-order-deliver-modal-submit').click();
  await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();
}

async function workTheList(page: Page, context: BrowserContext, shop: Shop, width: string): Promise<void> {
  const orders = await ordersOf(context, shop);
  const pending = orders.find((order) => order.status === 'pending');
  const invoiced = orders.find((order) => order.status === 'invoiced');
  expect([pending, invoiced].every(Boolean), JSON.stringify(orders)).toBe(true);
  await page.goto(`${A}/sales_order/orders`);
  await hook(page, 'sales-order-orders-search').locator('input').fill(shop.bar.name);
  await expect(shown(page).locator('[data-testid=sales-order-orders-row]')).toHaveCount(2);
  await snap(page, 'F08', width);

  await rowAction(page, 'sales-order-orders', pending!.id, 'view');
  const view = page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden)');
  await expect(view).toContainText(pending!.number);
  await snap(page, 'F09', width);
  await page.keyboard.press('Escape');
  await expect(view).toBeHidden();

  await rowAction(page, 'sales-order-orders', pending!.id, 'change');
  await expect(hook(page, `sales-order-line-${shop.beer.id}-quantity-plus`).first()).toBeAttached();
  const panel = await orderPanel(page);
  await expect(panel).toContainText(`Cambiar ${pending!.number}`);
  await hook(panel, `sales-order-line-${shop.beer.id}-quantity-plus`).click();
  await hook(panel, 'sales-order-save').click();
  await expect(toastSaying(page, `Pedido ${pending!.number} actualizado`)).toBeVisible();
  await snap(page, 'F10', width);

  await page.goto(`${A}/sales_order/orders`);
  await rowAction(page, 'sales-order-orders', invoiced!.id, 'repeat');
  await expect(toastSaying(page, `Líneas de ${invoiced!.number}`)).toBeVisible();
  await snap(page, 'F12', width);

  await page.goto(`${A}/sales_order/orders`);
  await rowAction(page, 'sales-order-orders', pending!.id, 'cancel');
  await page.locator('ion-modal').getByRole('button', { name: 'Cancelar pedido' }).click();
  await expect(toastSaying(page, `Pedido ${pending!.number} cancelado`)).toBeVisible();
  await snap(page, 'F11', width);
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a sales rep takes, delivers, invoices and works the orders at ${width}`, async ({ browser }) => {
    test.setTimeout(360_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    const shop = await shopFor(context, `${width}-${Date.now().toString(36)}`);
    await test.step('take an order and save it for later', () => takeAndSave(page, shop, width));
    await test.step('repeat the last order, weigh it and invoice it in cash', () => repeatAndInvoice(page, shop, width));
    await test.step('see, change, repeat and cancel from the list', () => workTheList(page, context, shop, width));
    await context.close();
  });
}
