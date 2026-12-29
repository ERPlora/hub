// flow: INVENTORY-F25, COMBO-F05 — the answer to a press is seen wherever the button is. On the product sheet scrolled
// down to its barcode, «Print barcode» says where the label went at the top of the sheet: that notice comes into view.
// In a menu's builder, «Edit details» on a course fills the form at the foot of the page, below every course: the page
// brings it into view with the cursor on its name. Before, nothing seemed to change. At 1440×900, 820×1180 and 375×667.
import { type BrowserContext, expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, dialog, productsReady, searchProducts, stamp } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { rowAction } from './service-helpers';
import { A } from './stack';

const turnedOn: string[] = [];

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

async function post<T>(context: BrowserContext, path: string, body: unknown): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(201);
  return res.data;
}

test('INVENTORY-F25: «Print barcode» with the sheet down at the code says where the label went, in view', async ({ page, context }) => {
  await login(page, A, '/');
  await turnOnMissing(context, A, ['inventory', 'printing'], turnedOn);
  const sku = `E2E-SEEN-${stamp()}`;
  const product = await createProduct(context, { name: `E2E Seen label ${sku}`, sku, price: 1210 });
  await page.goto('/inventory/products');
  await productsReady(page);
  await searchProducts(page, sku);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await rowAction(page, 'inventory-products', product.id, 'detail');
    const sheet = dialog(page, 'inventory-product-detail');
    await sheet.locator('.ep-form-modal__body').evaluate((body) => body.scrollTo({ top: body.scrollHeight }));
    await sheet.locator('[data-testid=inventory-product-detail-print-label]').click();
    const notice = sheet.locator('[data-testid=inventory-product-detail-label]');
    await expect(notice, `at ${size.width}×${size.height}: the answer comes into view`).toBeInViewport({ ratio: 1 });
    await capture(page, `APP-INVENTORY-F25-label-in-view-${size.width}x${size.height}`);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
  }
});

test('COMBO-F05: «Edit details» on a course brings the form at the foot of the builder into view', async ({ page, context }) => {
  await login(page, A, '/');
  await turnOnMissing(context, A, ['tax', 'inventory', 'combo'], turnedOn);
  const tag = stamp();
  const menu = await post<{ id: string }>(context, '/combo/combos', { name: `E2E Seen menu ${tag}`, kitchen_name: `SEEN ${tag}`, price: 1350, tax_category_key: 'restaurant.food' });
  const courses: { id: string }[] = [];
  for (const name of ['Starters', 'Mains', 'Sides', 'Desserts', 'Drinks']) courses.push(await post(context, '/combo/groups', { combo_id: menu.id, name }));
  try {
    await page.goto(`/combo/menus/${menu.id}`);
    const edit = shown(page).locator(`[data-testid=combo-course-${courses[0].id}-edit]`);
    const name = shown(page).locator('[data-testid=combo-course-form-name]');
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await edit.scrollIntoViewIfNeeded();
      await edit.click();
      await expect(shown(page).locator('[data-testid=combo-course-form-title]')).toContainText('Starters');
      await expect(name, `at ${size.width}×${size.height}: the form comes into view`).toBeInViewport({ ratio: 1 });
      await expect(name.locator('input')).toBeFocused();
      await capture(page, `APP-COMBO-F05-edit-in-view-${size.width}x${size.height}`);
      await shown(page).locator('[data-testid=combo-course-form-cancel]').click();
    }
  } finally {
    await api(context, A, 'POST', '/combo/combos/delete', { id: menu.id });
  }
});
