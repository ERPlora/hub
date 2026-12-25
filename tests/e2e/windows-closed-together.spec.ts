// flow: SALES_ORDER-F06, TABLE-F04
// Two windows, one over the other, that close at the same moment give the screen underneath back to a screen reader
// (`aria-hidden` off the root outlet) and let the page scroll again. Ionic used to count a window as open until its
// leave animation ended, so each of the two saw the other open and the screen stayed hidden until a reload: invoicing an
// order from its own window on a phone or a tablet, and deleting a table from its form. The patch of `@ionic/core` in
// `packages/ui/patches` leaves out the ones already closing.
import { expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { login, signedInSpanish } from './login';
import { FLEET_SIZES, screenOf, shown } from './page-on-view';
import { cleanRoom, stamp } from './sale-helpers';
import { cleanSalesOrders, hook, orderPanel, shopFor } from './sales-order-helpers';
import { post, rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const ZONE = `E2E Together ${RUN}`;
/** The sizes where the order is reviewed in a window of its own. */
const TOUCH_SIZES = FLEET_SIZES.filter((size) => size.width < 1000);

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  try {
    cleanSalesOrders();
    cleanRoom(ZONE);
  } finally {
    cleanInvoices();
  }
});

const openWindow = (page: Page, testid: string) => page.locator(`ion-modal[data-testid=${testid}]:not(.overlay-hidden)`);

/** No window is left open, and the screen is there again for a screen reader and scrolls. */
async function screenIsBack(page: Page): Promise<void> {
  await expect(page.locator('ion-modal.show-modal:not(.overlay-hidden)')).toHaveCount(0);
  await expect(screenOf(page)).not.toHaveAttribute('aria-hidden', 'true');
  await expect(page.locator('body')).not.toHaveClass(/backdrop-no-scroll/);
}

for (const viewport of TOUCH_SIZES) {
  test(`invoicing an order from its window gives the screen back at ${viewport.width}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, viewport, '/sales_order/new');
    const shop = await shopFor(context, `${viewport.width}-${Date.now().toString(36)}`);
    await openWhenFree(page, `${A}/sales_order/new`);
    await hook(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
    await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
    await hook(page, 'sales-order-see-catalog').click();
    await hook(page, `sales-order-product-${shop.beer.id}-quantity-plus`).click();

    const panel = await orderPanel(page);
    await hook(panel, 'sales-order-deliver').click();
    const charge = openWindow(page, 'sales-order-deliver-modal');
    await charge.getByRole('button', { name: 'Efectivo' }).click();
    await expect(screenOf(page), 'hidden under the windows').toHaveAttribute('aria-hidden', 'true');
    await hook(charge, 'sales-order-deliver-modal-submit').click();

    await expect(toastSaying(page, /Factura .+ emitida/)).toBeVisible();
    await screenIsBack(page);
    // By its role, as a screen reader finds it: the next customer is chosen there.
    await expect(shown(page).getByRole('searchbox')).toBeVisible();
    await context.close();
  });
}

test('deleting a table from its form gives the screen back', async ({ page, context }) => {
  await login(page, A, '/table/tables');
  const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: '1', name: ZONE, capacity: 4 });
  await openWhenFree(page, `${A}/table/tables?search=${encodeURIComponent(ZONE)}`);
  await rowAction(page, 'table-tables', table.id, 'edit');
  await openWindow(page, 'table-form').locator('[data-testid=table-form-delete]').click();
  await openWindow(page, 'table-form-delete-confirm').locator('[data-testid=table-form-delete-confirm-submit]').click();
  await screenIsBack(page);
});
