// A product priced for a hundred units in an order being taken, in the three viewports (390, 834 and 1440 wide), as the
// owner of `a`, in Spanish: the bar's price list has the screws at 3,50 € the hundred without VAT, which the row and the
// line say as «3,50 € / 100 ud». Typing 250 makes the line 8,75 €, the price of the hundred taken once for the share
// ordered, never a screw's rounded to the cent (4 cents, 10,00 €), and what the line and the total say is what is saved. Every row carries the run's tag; the orders go away
// after the file.
// flow: SALES_ORDER-F02 SALES_ORDER-F05
import { type BrowserContext, expect, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, orderPanel, pickBar, savedOrderOf, searchTheRun, type Shop, shopFor, snapOrder, typeBoxesOf } from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

test.afterAll(() => {
  cleanSalesOrders();
});

/** Screws priced for a hundred, at 3,50 € the hundred in the bar's price list. */
async function screwsOf(context: BrowserContext, shop: Shop): Promise<{ id: string }> {
  const made = await api<{ id: string }>(context, A, 'POST', '/inventory/products', {
    name: `e2e Tornillo ${shop.tag}`,
    sku: `E2E-SO-${shop.tag}-TOR`.toUpperCase(),
    price: 375,
    price_quantity: '100',
    pricing_unit: 'ud',
    tax_category_key: 'product.generic',
    initial_stock: '5000',
  });
  expect([200, 201], JSON.stringify(made.data)).toContain(made.status);
  const item = { price_list_id: shop.priceList.id, product_id: made.data.id, price: 350 };
  const added = await api(context, A, 'POST', '/pricing/price_items', item);
  expect([200, 201], JSON.stringify(added.data)).toContain(added.status);
  return made.data;
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a line priced for a hundred takes that price once for the share ordered, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `hun-${width}-${Date.now().toString(36)}`);
    const screws = await screwsOf(context, shop);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);
    await searchTheRun(page, shop);

    await test.step('250 screws are two and a half hundreds', async () => {
      const { price, amount } = await typeBoxesOf(page, screws.id, 250);
      await expect(price).toHaveText('3,50 € / 100 ud');
      await expect(amount).toHaveText('8,75 €');
      await snapOrder(page, `F02-price-per-hundred-${width}`);
    });

    let savedId = '';
    await test.step('what the order says is what is saved', async () => {
      const panel = await orderPanel(page);
      const line = hook(panel, `sales-order-line-${screws.id}`);
      await expect(line.locator('.order-lines__meta')).toHaveText('3,50 € / 100 ud');
      await expect(line.locator('.order-lines__amount')).toHaveText('8,75 €');
      const subtotal = hook(panel, 'sales-order-breakdown-row').filter({ hasText: 'Total sin IVA' }).locator('dd');
      await expect(subtotal).toHaveText('8,75 €');
      await snapOrder(page, `F05-price-per-hundred-order-${width}`);
      await hook(panel, 'sales-order-save').click();
      await expect(toastSaying(page, /Pedido P-\d{4}-\d{4} guardado/)).toBeVisible();
      const saved = await savedOrderOf<{ id: string; base_amount: number; lines: { boxes: number; unit_price: number; price_quantity: string; amount: number }[] }>(
        context,
        shop.bar.name,
      );
      savedId = saved.id;
      expect([saved.lines.map((each) => [each.boxes, each.unit_price, each.price_quantity, each.amount]), saved.base_amount]).toEqual([
        [[250, 350, '100.000', 875]],
        875,
      ]);
    });

    await test.step('the saved order says its price with what it covers', async () => {
      await openWhenFree(page, `${A}/sales_order/orders?open=${savedId}&modal=record`);
      const line = page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden) [data-testid=sales-order-view-line]');
      await expect(line).toContainText('3,50 € / 100 ud');
      await expect(line).toContainText('8,75 €');
      await snapOrder(page, `F09-price-per-hundred-view-${width}`);
    });
    await context.close();
  });
}
