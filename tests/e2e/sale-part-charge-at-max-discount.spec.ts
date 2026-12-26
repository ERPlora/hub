// An employee charges one line of a check whose fixed amount off is right at the business's maximum discount: the cent
// its share rounds asks for no manager. The line is marked and charged from the till, its «Charge» sheet seen at the
// three sizes, and the rest of the check is charged after it. What the run makes is deleted.
// flow: SALE-F22, SALE-F14, SALE-F34

import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { openCharge } from './sale-charge-helpers';
import { cashiersTill, chargeByApi, openTillCart, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
const DESK = THREE_SIZES[2];

test('SALE-F22: an employee charges one line of a check with its fixed amount off right at the maximum', async ({ browser }) => {
  const owner = await browser.newContext({ baseURL: A });
  await login(await owner.newPage(), A, '/sale/pos');
  const { allow_discounts, max_discount_percent } = (await api<{ allow_discounts: boolean; max_discount_percent: number }>(owner, A, 'GET', '/sale/settings')).data;
  const made: Product[] = [];
  const cashier = await cashiersTill(browser);
  try {
    expect((await api(owner, A, 'POST', '/sale/settings', { allow_discounts: true, max_discount_percent: 10 })).status).toBe(200);
    for (const [code, price] of [['TEA', 155], ['JUI', 245]] as const) {
      made.push(await createProduct(owner, { name: `e2e ${code} ${RUN}`, sku: `E2E-CAP-${code}-${RUN}`, price, tax_category_key: 'restaurant.drink' }));
    }
    const check = await api<{ id: string }>(owner, A, 'POST', '/sale/orders', { label: `e2e cap ${RUN}`, lines: made.map((p) => ({ product: p.sku })) });
    expect(check.status, JSON.stringify(check.data)).toBe(201);
    // 0,40 € off 1,55 € and 2,45 €: the 10 % of the whole check.
    expect((await api(owner, A, 'POST', '/sale/orders/set_discount', { order_id: check.data.id, discount_percent: '0', discount_amount: 40 })).status).toBe(200);
    const methods = await api<{ rows: { id: string; type: string }[] }>(owner, A, 'GET', '/sale/payment_methods');
    const card = methods.data.rows.find((row) => row.type === 'card')!.id;

    const { page } = cashier;
    await page.setViewportSize(DESK);
    await page.goto(`${A}/sale/pos?order=${check.data.id}`);
    await tillReady(page);
    await openTillCart(page);
    await shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: made[0].name }).locator('[data-testid$=-mark]').first().click();
    const sheet = await openCharge(page);
    const total = sheet.locator('[data-testid=sale-checkout-total]');
    await expect(total).toContainText(/1[.,]39/);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await expect(total).toBeVisible();
      await capture(page, `sale-part-at-max-${size.width}x${size.height}`);
    }
    await page.setViewportSize(DESK);
    await sheet.locator(`[data-testid=sale-checkout-method-${card}]`).click();
    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
    expect((await chargeByApi(cashier.context, { order_id: check.data.id, payments: [{ method: 'card' }] })).total).toBe(221);
  } finally {
    expect((await api(owner, A, 'POST', '/sale/settings', { allow_discounts, max_discount_percent })).status).toBe(200);
    for (const product of made) await api(owner, A, 'POST', '/inventory/products/delete', { id: product.id });
    await cashier.context.close();
    await owner.close();
  }
});
