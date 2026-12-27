// flow: SALES_ORDER-F05
// The answer of «Save order» lost on its way in Chrome (hub#4538), the connection cut after the server saved the order.
// The notice says that it could not be confirmed, not that it failed, and «Retry» keeps the order the first try saved:
// Orders has one per try, at every size. What this file makes is deleted after it.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { signedInSpanish } from './login';
import { loseTheAnswer } from './lost-answer';
import { FLEET_SIZES, horizontalOverflow } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { cleanSalesOrders, hook, orderPanel, ordersOfTheBar, pickBar, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const UNKNOWN = 'No hemos podido confirmar si el pedido se guardó. Si vuelves a guardarlo no se duplicará.';

test.afterAll(() => cleanSalesOrders());

test('SALES_ORDER-F05: «Reintentar» after a lost answer keeps the order already saved', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/sales_order/orders');
  try {
    const shop = await shopFor(context, `${stamp()}-lost-save`);
    for (const [index, size] of FLEET_SIZES.entries()) {
      await page.setViewportSize(size);
      await page.goto(`${A}/sales_order/new`);
      await pickBar(page, shop);
      await hook(page, `sales-order-product-${shop.beer.id}-quantity-plus`).click();
      const panel = await orderPanel(page);

      const said = await loseTheAnswer(page, '/sales_order/orders');
      await hook(panel, 'sales-order-save').click();
      const notice = hook(panel, 'sales-order-save-failed');
      await expect(notice).toContainText(UNKNOWN);
      await expect(notice).not.toContainText('No se pudo guardar el pedido');
      expect(said().status).toBe(201);
      await expect(hook(panel, 'sales-order-save')).toBeEnabled();
      const retry = hook(panel, 'sales-order-save-retry');
      await retry.scrollIntoViewIfNeeded();
      await expect(retry).toBeInViewport();
      expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBeLessThanOrEqual(0);
      await capture(page, `sales-order-save-lost-answer-${size.width}x${size.height}`);

      await retry.click();
      const { number } = said().body as { number: string };
      await expect(toastSaying(page, `Pedido ${number} guardado`)).toBeVisible();
      const orders = psql(`select count(*) from sales_order_salesorder where customer_id = '${shop.bar.id}'`);
      expect(orders, `${size.width}x${size.height}`).toBe(String(index + 1));
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await ordersOfTheBar(page, shop, FLEET_SIZES.length);
  } finally {
    await context.close();
  }
});
