// flow: SALE-F04, SALE-F18
// What the till pins in a box that scrolls stays over what scrolls: on a low phone the customer's fields of an invoice
// pass under the foot of the charge sheet, never over «Check the tax ID», and the checks of «Open checks» pass under the
// notice that one could not be deleted.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { touchedOverPinned } from './pinned-part';
import { chargeSheet } from './sale-checkout-helpers';
import { addToTill, cleanTill, openTillCart, stamp, tillIn } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
/** Enough open checks for their list to scroll at the desk too. */
const CHECKS = 14;
let product: Product;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/sale/pos');
  product = await createProduct(context, { name: `E2E Pinned ${RUN}`, sku: `E2E-PINNED-${RUN}`, price: 1200 });
  await context.close();
});

test.afterAll(cleanTill);

test('SALE-F04: the fields of an invoice scroll under the foot of the charge sheet, never over its button', async ({ page, context }) => {
  await page.setViewportSize(THREE_SIZES[0]);
  await tillIn(page, context, 'es');
  await addToTill(page, product);
  await openTillCart(page);
  const sheet = await chargeSheet(page);
  await sheet.locator('[data-testid=sale-checkout-doc-invoice]').click();
  await sheet.locator('[data-testid=sale-checkout-recipient-name] input').fill('Talleres Pérez SL');
  await sheet.locator('[data-testid=sale-checkout-recipient-address] input').fill('Calle Luna 3, Madrid');
  await sheet.locator('[data-testid=sale-checkout-recipient-tax-id] input').fill('50123456A');
  const charge = sheet.locator('[data-testid=sale-checkout-confirm]');
  await expect(charge).toHaveText('Revisa el NIF');

  const foot = await touchedOverPinned(sheet.locator('[data-testid=sale-checkout]'), 'ion-footer');
  expect(foot.scrolled, 'the sheet is taller than a low phone').toBeGreaterThan(0);
  expect(foot.over, 'what lies over the foot').toEqual([]);

  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(charge).toBeInViewport({ ratio: 1 });
    const label = `${size.width}x${size.height}`;
    await capturedFitting(page, `SALE-F04-recipient-under-foot-${label}`, label);
  }
});

test('SALE-F18: the open checks scroll under the notice that one could not be deleted', async ({ page, context }) => {
  await tillIn(page, context, 'es');
  for (let check = 1; check <= CHECKS; check++) {
    const order = await api(context, A, 'POST', '/sale/orders', { label: `e2e pinned ${check} ${RUN}`, lines: [{ product: product.sku }] });
    expect(order.status, JSON.stringify(order.data)).toBe(201);
  }
  await page.route('**/sale/orders/void', (route) => route.abort());
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.reload();
    await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
    await openTillCart(page);
    await shown(page).locator('[data-testid=pos-open-checks]').click();
    const list = shown(page).locator('[data-testid=pos-checks]');
    const bin = list.locator('[data-testid^=pos-parked-][data-testid$=-delete]').first();
    await bin.click();
    await bin.click();
    await expect(list.locator('[data-testid=pos-checks-error]')).toBeVisible();

    const label = `${size.width}x${size.height}`;
    const notice = await touchedOverPinned(list, '[data-testid=pos-checks-error]');
    expect(notice.scrolled, `the list scrolls at ${label}`).toBeGreaterThan(0);
    expect(notice.over, `what lies over the notice at ${label}`).toEqual([]);
    await list.evaluate((box) => { box.scrollTop = 260; });
    await capture(page, `SALE-F18-checks-under-notice-${label}`);
  }
});
