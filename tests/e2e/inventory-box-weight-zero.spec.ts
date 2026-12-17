// Editing pork loin sold by the kilo, «Approximate weight per box (kg)» = 0 (or 0,000) and «Save changes»: the field says
// why under it, nothing is sent while it says so and the product keeps its weight; the reason goes once the field is
// emptied, and «Save changes» then removes the weight. At the three sizes; the run's products are removed after it.
// flow: INVENTORY-F26

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import {
  cleanInventory,
  createProduct,
  fill,
  presentedDialog,
  type Product,
  productBySku,
  productsReady,
  searchProducts,
  stamp,
  VIEWPORTS,
} from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { rowAction } from './service-helpers';
import { A } from './stack';

const REASON = /^(Type a quantity greater than 0\.|Escribe una cantidad mayor que 0\.)$/;
const FIELD = 'inventory-product-box-weight';

test.afterAll(() => {
  cleanInventory();
});

/** The «Approximate weight per box (kg)» field of `form` and the reason it shows under it. */
const boxField = (form: Locator) => form.locator(`[data-testid=${FIELD}]`);
const reason = (form: Locator) => boxField(form).locator('.error-text');

/** The weight per box the API gives for the product `sku`. */
async function boxWeight(context: BrowserContext, sku: string): Promise<string | null> {
  return ((await productBySku(context, sku)) as Product & { box_weight: string | null }).box_weight;
}

/** How many edits of a product the page has sent since it was called. */
function countUpdates(page: Page): () => number {
  let sent = 0;
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/inventory/products/update') sent += 1;
  });
  return () => sent;
}

for (const viewport of VIEWPORTS) {
  test(`INVENTORY-F26: a weight per box of zero says why under its field and is not saved (${viewport.label})`, async ({ page, context }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    const sku = `E2E-BOX0-${viewport.label}-${stamp()}`;
    await login(page, A, '/inventory/products');
    await saveSessionForTheSweep(context);
    const loin = await createProduct(context, { name: 'E2E Pork loin', sku, price: 900, unit: 'kg', box_weight: '5' });
    const updates = countUpdates(page);
    await productsReady(page);
    await searchProducts(page, sku);

    const form = await presentedDialog(page, 'inventory-product-form', () => rowAction(page, 'inventory-products', loin.id, 'edit'));
    const save = form.locator('[data-testid=inventory-product-form-submit]');
    for (const zero of ['0', '0,000']) {
      await fill(form, FIELD, zero);
      await save.click();
      await expect(reason(form)).toHaveText(REASON);
      await expect(boxField(form)).toHaveClass(/ion-invalid/);
      await expect(form).toBeVisible();
    }
    await reason(form).scrollIntoViewIfNeeded();
    await capture(page, `INVENTORY-F26-box-weight-zero-${viewport.label}`);
    expect(updates()).toBe(0);
    expect(await boxWeight(context, sku)).toBe('5.000');

    await fill(form, FIELD, '');
    await expect(reason(form)).toBeHidden();
    await save.click();
    await expect(form).toBeHidden();
    await expect.poll(() => boxWeight(context, sku)).toBeNull();
  });
}
