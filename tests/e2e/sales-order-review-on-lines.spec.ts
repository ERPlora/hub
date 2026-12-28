// «Revisar pedido» on a phone, upright (375 × 667) and turned sideways (779 × 384), as the owner of `a`, in Spanish: with
// boxes of the lager and of the loin taken for the bar, the window of the order opens on its lines, with no ring around
// them, and not in the boxes of the first one, where a phone would raise its keyboard over them. Every row carries the
// run's tag; the orders go away after the file.
// flow: SALES_ORDER-F02 SALES_ORDER-F04
import { expect, test } from '@playwright/test';

import { saveSessionForTheSweep, signedInSpanish } from './login';
import { focusedAndRing, FOUR_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, pickBar, shopFor, snapOrder, typeBoxes, typeBoxesOf } from './sales-order-helpers';
import { A } from './stack';

test.afterAll(() => {
  cleanSalesOrders();
});

const PHONES = [FOUR_SIZES[0], { label: '779x384', width: 779, height: 384 }] as const;

for (const { label: size, ...viewport } of PHONES) {
  test(`«Revisar pedido» opens the order on its lines, not in the boxes of the first one, at ${size}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `review-${size}-${Date.now().toString(36)}`);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);
    await typeBoxes(page, shop, 10);
    await typeBoxesOf(page, shop.loin.id, 2);

    await hook(page, 'sales-order-review').click();
    const window = page.locator('ion-modal[data-testid=sales-order-panel-window]:not(.overlay-hidden)');
    await expect(window).toBeVisible();
    await expect.poll(() => focusedAndRing(page)).toBe('sales-order-lines none');
    for (const id of [shop.beer.id, shop.loin.id]) await expect(hook(window, `sales-order-line-${id}`)).toBeInViewport();
    await snapOrder(page, `F04-review-on-lines-${size}`);
    await context.close();
  });
}
