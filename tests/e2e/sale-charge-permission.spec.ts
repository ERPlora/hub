// flow: SALE-F01 and BASE-F130 (apps/sale/WORKBOOK.md, base/WORKBOOK.md)
// The owner gives the employee, who is at the till with something on the check, a role of the business without «Take
// payments»: «Charge» goes at once, without a reload, while the check, its total and the rest stay. What needs that
// permission, asked anyway (the API), is refused naming it by its phrase, never by its code. Back to their own role,
// «Charge» returns. With the charge window already open, the window says the refusal in those words, with no «Retry»,
// until their role is back.
// The role, the product and the check are the run's own.
import { type Browser, expect, test } from '@playwright/test';

import { uniqueName } from './business';
import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { hostPage } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { addToTill, cleanSales, linesOf, openTillCart, stamp, tillReady } from './sale-helpers';
import { A } from './stack';

const REFUSED = /^(You don't have permission to “Take payments”\.|No tienes permiso para «Cobrar»\.)\s*$/;

/** The employee at the till with the run's own product on the check, and the owner with a role of the business that
 *  leaves charging out, to give them. */
async function tillAndRole(browser: Browser) {
  const owner = await hostPage(browser, A, { next: '/employees#roles' });
  const till = await hostPage(browser, A, { next: '/sale/pos', credentials: EMPLOYEE });
  const person = psql(`select username from auth_user where email = '${EMPLOYEE.email}'`);
  const run = stamp();
  const product = await createProduct(owner.context, { sku: `E2E-NOCHARGE-${run}`, name: `E2E no charge ${run}`, price: 220 });
  const made = await api<{ key: string }>(owner.context, A, 'POST', '/roles', { based_on: 'hub_employee', name: uniqueName('Cashier') });
  expect(made.status).toBe(200);
  const role = made.data.key;
  const off = await api(owner.context, A, 'POST', '/roles/update', { role, states: { 'sale.take_payment': 'off' } });
  expect(off.status).toBe(200);
  const give = (key: string) => api<{ role: string }>(owner.context, A, 'POST', '/roles/assign', { person, role: key });
  const done = async () => {
    await give('hub_employee');
    expect((await api(owner.context, A, 'POST', '/roles/delete', { role })).status).toBe(200);
    await owner.context.close();
    await till.context.close();
  };
  await tillReady(till.page);
  await addToTill(till.page, product);
  await openTillCart(till.page);
  await expect(linesOf(till.page, product)).toHaveCount(1);
  return { till, product, role, give, done };
}

test.afterAll(() => {
  cleanSales();
  cleanInventory();
});

test('SALE-F01 BASE-F130: a role without «Take payments» takes «Charge» off the open till, and a charge asked anyway is refused in words', async ({
  browser,
}) => {
  const { till, product, role, give, done } = await tillAndRole(browser);
  const charge = shown(till.page).locator('[data-testid=pos-charge]');
  try {
    await expect(charge).toBeVisible();
    await till.page.evaluate(() => Object.assign(window, { e2eStillHere: true }));

    expect(await give(role)).toMatchObject({ status: 200, data: { role } });
    await expect(charge).toHaveCount(0);
    await expect(linesOf(till.page, product)).toHaveCount(1);
    await expect(shown(till.page).locator('[data-testid=pos-total]')).toBeVisible();
    expect(await till.page.evaluate(() => (window as { e2eStillHere?: boolean }).e2eStillHere)).toBe(true);

    const refused = await api<{ error: { code: string; message: string } }>(till.context, A, 'GET', '/sale/checkout/steps');
    expect(refused.status).toBe(403);
    expect(refused.data.error.code).toBe('permission_denied');
    expect(refused.data.error.message).toMatch(REFUSED);

    for (const size of THREE_SIZES) {
      await till.page.setViewportSize(size);
      await openTillCart(till.page);
      await expect(linesOf(till.page, product)).toHaveCount(1);
      await expect(charge).toHaveCount(0);
      await capture(till.page, `sale-charge-permission-no-charge-${size.label}`);
    }

    expect(await give('hub_employee')).toMatchObject({ status: 200, data: { role: 'hub_employee' } });
    await expect(charge).toBeVisible();
  } finally {
    await done();
  }
});

test('SALE-F01 BASE-F130: the charge window open when the role loses «Take payments» says so in words, with no «Retry»', async ({
  browser,
}) => {
  const { till, role, give, done } = await tillAndRole(browser);
  try {
    await shown(till.page).locator('[data-testid=pos-charge]').click();
    await expect(till.page.locator('[data-testid=sale-checkout-total]').filter({ visible: true })).toBeVisible();
    // The tenders come once the window has read everything: the refusal arrives over what it already shows.
    await expect(till.page.locator('[data-testid=sale-checkout-tendered]').filter({ visible: true })).toBeVisible();
    const refusal = till.page.locator('[data-testid=sale-checkout-steps-error]').filter({ visible: true });

    expect(await give(role)).toMatchObject({ status: 200, data: { role } });
    await expect(refusal).toHaveText(REFUSED);
    await expect(till.page.locator('[data-testid=sale-checkout-steps-reload]').filter({ visible: true })).toHaveCount(0);
    for (const size of THREE_SIZES) {
      await till.page.setViewportSize(size);
      await expect(refusal).toBeVisible();
      await capture(till.page, `sale-charge-permission-window-${size.label}`);
    }

    // Back to their own role: the notice goes with the window still open, and a window opened again does not bring it.
    expect(await give('hub_employee')).toMatchObject({ status: 200, data: { role: 'hub_employee' } });
    await expect(refusal).toHaveCount(0);
    await till.page.locator('[data-testid=sale-checkout-close]').filter({ visible: true }).click();
    await shown(till.page).locator('[data-testid=pos-charge]').click();
    await expect(till.page.locator('[data-testid=sale-checkout-tendered]').filter({ visible: true })).toBeVisible();
    await expect(refusal).toHaveCount(0);
  } finally {
    await done();
  }
});
