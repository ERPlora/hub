// A volume price of the customer's price list in an order being taken, in the three viewports (390, 834 and 1440 wide),
// as the owner of `a`, in Spanish: the bar's list has the lager at 15,96 € the box and, from 10 boxes, at 14,90 €. Typing
// 12 boxes moves the row and the line to 14,90 €, going down to 9 moves them back, and what the line and the total say
// is what is saved. Every row carries the run's tag; the orders go away after the file.
// flow: SALES_ORDER-F02 SALES_ORDER-F05
import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, orderPanel, pickBar, savedOrderOf, type Shop, shopFor, snapOrder, typeBoxes } from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

test.afterAll(() => {
  cleanSalesOrders();
});

/** The bar's price list, with the lager also at 14,90 € from 10 boxes. */
async function fromTenBoxes(context: BrowserContext, shop: Shop): Promise<void> {
  const item = { price_list_id: shop.priceList.id, product_id: shop.beer.id, price: 1490, min_quantity: '10' };
  const added = await api(context, A, 'POST', '/pricing/price_items', item);
  expect([200, 201], JSON.stringify(added.data)).toContain(added.status);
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
      await snapOrder(page, `F02-volume-price-${width}`);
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
      await snapOrder(page, `F05-volume-price-order-${width}`);
      await hook(panel, 'sales-order-save').click();
      await expect(toastSaying(page, /Pedido P-\d{4}-\d{4} guardado/)).toBeVisible();
      const saved = await savedOrderOf(context, shop.bar.name);
      expect([saved.lines.map((each) => [each.boxes, each.unit_price, each.amount]), saved.base_amount]).toEqual([[[12, 1490, 17880]], 17880]);
    });
    await context.close();
  });
}
