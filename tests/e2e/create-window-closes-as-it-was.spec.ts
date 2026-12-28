// flow: INVENTORY-F01, TAX-F02 · hub#4973 — «New product» turned into «Editing product — …», with «Cancel editing»,
// «Save changes» and no «Initial stock», while it closed after «Save»; «New tax category» emptied its fields. Ionic
// keeps a closing window painted while its leave animation plays: every frame from «Save» until it is gone shows its
// title, its buttons and its fields as they were (only «Save» says it is saving meanwhile).
// Real hub, SaaS, Taxes and Inventory; the product and the category made are removed.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { fill, pickCombo, presentedDialog, productsReady, stamp } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { EVIDENCE_SIZES } from './screen';
import { A } from './stack';
import { watchTheWindow } from './window-frames';

const TAG = 'E2E4973';

test.afterAll(() => {
  const made = `select id from inventory_product where name like '${TAG}%'`;
  psql(`delete from inventory_stockmovement where product_id in (${made})`);
  psql(`delete from inventory_productcategory where product_id in (${made})`);
  psql(`delete from inventory_product where name like '${TAG}%'`);
  psql(`delete from tax_taxcategory where name like '${TAG}%'`);
});

for (const size of EVIDENCE_SIZES) {
  test(`INVENTORY-F01 ${size.label}: a new product closes as it was when «Save» was pressed`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/inventory/products');
    await productsReady(page);
    const form = await presentedDialog(page, 'inventory-product-form', () => shown(page).locator('[data-testid=inventory-products-add]').click());
    await fill(form, 'inventory-product-name', `${TAG} ${size.label} ${stamp()}`);
    await fill(form, 'inventory-product-price', '4,50');
    await fill(form, 'inventory-product-initial-stock', '12');
    await pickCombo(page, form.locator('[data-testid=inventory-product-tax]'), 'generic', /Product — generic/);
    await capture(page, `inventory-new-product-${size.label}`);
    const watched = await watchTheWindow(page, 'inventory-product-form');
    await form.locator('[data-testid=inventory-product-form-submit]').click();
    const seen = await watched.seen();
    await expect(form).toBeHidden();
    expect(seen.titles).toEqual(['New product']);
    expect(seen.buttons.filter((row) => row !== 'Cancel | Saving…')).toEqual(['Cancel | Save']);
    expect(seen.fields['inventory-product-initial-stock']).toEqual(['12']);
  });

  test(`TAX-F02 ${size.label}: a new tax category closes with what was typed`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/tax/categories');
    const form = await presentedDialog(page, 'tax-category-form', () => shown(page).locator('[data-testid=tax-categories-add]').click());
    const key = `e2e.hub4973_${Date.now().toString(36)}`;
    await form.locator('[data-testid=tax-category-form-key] input').fill(key);
    await form.locator('[data-testid=tax-category-form-name] input').fill(`${TAG} ${size.label}`);
    await capture(page, `tax-new-category-${size.label}`);
    const watched = await watchTheWindow(page, 'tax-category-form');
    await form.locator('[data-testid=tax-category-form-submit]').click();
    const seen = await watched.seen();
    await expect(form).toBeHidden();
    expect(seen.titles).toEqual(['New tax category']);
    expect([seen.fields['tax-category-form-key'], seen.fields['tax-category-form-name']]).toEqual([[key], [`${TAG} ${size.label}`]]);
  });
}
