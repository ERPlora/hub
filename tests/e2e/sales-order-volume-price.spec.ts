// A volume price of the customer's price list in an order being taken, in the three viewports (390, 834 and 1440 wide),
// as the owner of `a`, in Spanish: the bar's list has the lager at 15,96 € the box and, from 10 boxes, at 14,90 €. Typing
// 12 boxes moves the row and the line to 14,90 €, going down to 9 moves them back, and what the line and the total say
// is what is saved. Every row carries the run's tag; the orders go away after the file.
// flow: SALES_ORDER-F02 SALES_ORDER-F05
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, orderPanel, type Shop, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { settled } from './still';
import { toastSaying } from './toast-helpers';

interface Saved {
  base_amount: number;
  lines: { boxes: number; unit_price: number; amount: number }[];
}

test.afterAll(() => {
  cleanSalesOrders();
});

/** The bar's price list, with the lager also at 14,90 € from 10 boxes. */
async function fromTenBoxes(context: BrowserContext, shop: Shop): Promise<void> {
  const item = { price_list_id: shop.priceList.id, product_id: shop.beer.id, price: 1490, min_quantity: '10' };
  const added = await api(context, A, 'POST', '/pricing/price_items', item);
  expect([200, 201], JSON.stringify(added.data)).toContain(added.status);
}

async function pickBar(page: Page, shop: Shop): Promise<void> {
  await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
  const row = shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name });
  await expect(row).toHaveCount(1);
  await row.click();
  await expect(hook(page, 'sales-order-customer-name')).toHaveText(shop.bar.name);
  await hook(page, 'sales-order-products-tabs').locator('ion-segment-button', { hasText: 'Catálogo' }).click();
}

/** Types `boxes` of the lager in its row of the catalog: the price and the amount it then says. */
async function typeBoxes(page: Page, shop: Shop, boxes: number): Promise<{ price: Locator; amount: Locator }> {
  const field = hook(page, `sales-order-product-${shop.beer.id}-quantity-field`);
  await field.fill(String(boxes));
  await field.press('Enter');
  const row = hook(page, `sales-order-product-${shop.beer.id}`);
  return { price: row.locator('.product-rows__price'), amount: hook(page, `sales-order-product-${shop.beer.id}-amount`) };
}

async function snap(page: Page, flow: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), `${flow}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-${flow}`);
}

async function savedOrder(context: BrowserContext, shop: Shop): Promise<Saved> {
  const listed = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/sales_order/orders?search=${encodeURIComponent(shop.bar.name)}`);
  expect(listed.data.rows, JSON.stringify(listed.data)).toHaveLength(1);
  return (await api<Saved>(context, A, 'GET', `/sales_order/orders/detail?id=${listed.data.rows[0].id}`)).data;
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a line takes the volume price of the price list from the boxes it starts at, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `vol-${width}-${Date.now().toString(36)}`);
    await fromTenBoxes(context, shop);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);

    await test.step('12 boxes reach the price from 10 boxes', async () => {
      const { price, amount } = await typeBoxes(page, shop, 12);
      await expect(price).toHaveText('14,90 €');
      await expect(amount).toHaveText('178,80 €');
      await snap(page, `F02-volume-price-${width}`);
    });

    await test.step('9 boxes go back to the price of one box', async () => {
      const { price, amount } = await typeBoxes(page, shop, 9);
      await expect(price).toHaveText('15,96 €');
      await expect(amount).toHaveText('143,64 €');
    });

    await test.step('what the order says is what is saved', async () => {
      await typeBoxes(page, shop, 12);
      const panel = await orderPanel(page);
      const line = hook(panel, `sales-order-line-${shop.beer.id}`);
      await expect(line.locator('.order-lines__meta')).toHaveText('14,90 €');
      await expect(line.locator('.order-lines__amount')).toHaveText('178,80 €');
      const subtotal = hook(panel, 'sales-order-breakdown-row').filter({ hasText: 'Total sin IVA' }).locator('dd');
      await expect(subtotal).toHaveText('178,80 €');
      await snap(page, `F05-volume-price-order-${width}`);
      await hook(panel, 'sales-order-save').click();
      await expect(toastSaying(page, /Pedido P-\d{4}-\d{4} guardado/)).toBeVisible();
      const saved = await savedOrder(context, shop);
      expect([saved.lines.map((each) => [each.boxes, each.unit_price, each.amount]), saved.base_amount]).toEqual([[[12, 1490, 17880]], 17880]);
    });
    await context.close();
  });
}
