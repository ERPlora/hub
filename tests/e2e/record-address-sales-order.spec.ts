// What is open in Sales orders is in its address, at 390, 834 and 1440, as the owner of `a`, in Spanish. An order seen
// with the eye opens in a window over the list (`open=<id>&modal=record`): it comes back after a reload, copies its link,
// opens from it in another tab, and Back or its own button closes it. A pending order being changed (`?change=<id>`)
// comes back after a reload with its lines, and leaves the address once saved. And the price list of a customer who has
// ordered nothing stays in the header while a search finds nothing. The orders go away after the file.
// flow: SALES_ORDER-F02 SALES_ORDER-F09 SALES_ORDER-F10
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { allowsTheClipboard, copiesItsLink, newTab } from './record-address-helpers';
import { cleanSalesOrders, hook, orderPanel, type Shop, shopFor } from './sales-order-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { post } from './task-helpers';
import { toastSaying } from './toast-helpers';

allowsTheClipboard();
test.afterAll(() => cleanSalesOrders());

interface Order {
  id: string;
  number: string;
}

const pendingOrder = (context: BrowserContext, shop: Shop): Promise<Order> =>
  post<Order>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines: [{ product_id: shop.beer.id, boxes: 2, discount: '0' }], delivery_date: '2099-01-05', note: '' });

const NAMED = /[?&]open=|[?&]modal=/;
/** Reloads, again while the business answers it is busy. */
const reload = (page: Page) => openWhenFree({ goto: () => page.reload() }, page.url());
/** `open` brings a customer's products: done once the catalog, the last of its reads, has answered. A reload or a save
 *  while it is on its way finds the business busy: Free runs one transaction at once. */
async function withCatalog(page: Page, open: () => Promise<unknown>): Promise<void> {
  const catalog = page.waitForResponse((answer) => new URL(answer.url()).pathname === '/api/sales_order/catalog');
  await open();
  await (await catalog).finished();
}
const orderWindow = (page: Page) => page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden)');

async function snap(page: Page, name: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, name);
}

async function chooseBar(page: Page, shop: Shop): Promise<void> {
  await openWhenFree(page, `${A}/sales_order/new`);
  await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
  await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
}

async function theOrderInItsWindow(page: Page, order: Order, shop: Shop, width: string): Promise<void> {
  const view = orderWindow(page);
  const list = `${A}/sales_order/orders?search=${encodeURIComponent(shop.bar.name)}`;
  await openWhenFree(page, list);
  await rowAction(page, 'sales-order-orders', order.id, 'view');
  await expect(page).toHaveURL(new RegExp(`[?&]open=${order.id}&modal=record$`));
  await reload(page);
  await expect(view).toContainText(order.number);
  await expect(view).toContainText(shop.beer.name);
  await snap(page, `SALES-ORDER-ADDRESS-view-${width}`);
  await copiesItsLink(page, 'sales-order-view-copy-link');

  const shared = await newTab(page.context(), page.url(), page.viewportSize()!);
  await expect(orderWindow(shared)).toContainText(order.number);
  await hook(orderWindow(shared), 'sales-order-view-close').click();
  await expect(orderWindow(shared)).toHaveCount(0);
  await expect(shared).not.toHaveURL(NAMED);
  await shared.close();

  await page.goBack();
  await expect(view).toHaveCount(0);
  await expect(page).not.toHaveURL(NAMED);
  await expect(page).toHaveURL(/[?&]search=/);

  // Delivered from its window: it closes, leaves the address, and the payment opens over the list.
  await rowAction(page, 'sales-order-orders', order.id, 'view');
  await hook(view, 'sales-order-view-deliver').click();
  const deliver = page.locator('ion-modal[data-testid=sales-order-deliver-modal]:not(.overlay-hidden)');
  await expect(deliver).toBeVisible();
  await expect(view).toHaveCount(0);
  await expect(page).not.toHaveURL(NAMED);
  await settled(page);
  await expect(deliver).toBeVisible();
  await hook(deliver, 'sales-order-deliver-modal-close').click();
  await expect(deliver).toHaveCount(0);
}

async function theOrderBeingChanged(page: Page, order: Order, shop: Shop, width: string): Promise<void> {
  await withCatalog(page, () => rowAction(page, 'sales-order-orders', order.id, 'change'));
  const address = new RegExp(`/sales_order/new\\?change=${order.id}$`);
  await expect(hook(page, `sales-order-line-${shop.beer.id}-quantity-plus`).first()).toBeAttached();
  await expect(page).toHaveURL(address);
  await withCatalog(page, () => reload(page));
  await expect(hook(page, `sales-order-line-${shop.beer.id}-quantity-plus`).first()).toBeAttached();
  await expect(page).toHaveURL(address);
  const panel = await orderPanel(page);
  await expect(panel).toContainText(`Cambiar ${order.number}`);
  await snap(page, `SALES-ORDER-ADDRESS-change-${width}`);
  await hook(panel, `sales-order-line-${shop.beer.id}-quantity-plus`).click();
  await hook(panel, 'sales-order-save').click();
  await expect(toastSaying(page, `Pedido ${order.number} actualizado`)).toBeVisible();
  await expect(page).toHaveURL(/\/sales_order\/new$/);
  await expect(hook(page, 'sales-order-customers-search')).toBeVisible();
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`the order open or being changed, and the customer’s price list, stay at ${width}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/orders');
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
    const shop = await shopFor(context, `${width}-${Date.now().toString(36)}`);

    await test.step('the price list stays while a search finds nothing', async () => {
      await chooseBar(page, shop);
      const priceList = hook(page, 'sales-order-customer-chip').filter({ hasText: `e2e Tarifa ${shop.tag}` });
      await expect(priceList).toBeVisible();
      await hook(page, 'sales-order-products-tabs').locator('[title="Buscar en todo"]').click();
      await hook(page, 'sales-order-product-search').locator('input').fill('xyzw');
      await expect(shown(page)).toContainText('Nada coincide con «xyzw»');
      await expect(priceList).toBeVisible();
      await snap(page, `SALES-ORDER-ADDRESS-price-list-${width}`);
    });

    const order = await pendingOrder(context, shop);
    await test.step('the order seen from the list', () => theOrderInItsWindow(page, order, shop, width));
    await test.step('the order being changed', () => theOrderBeingChanged(page, order, shop, width));
    await context.close();
  });
}
