// flow: INVENTORY-F01 · hub#2539 — «New product» kept «Save» off without a word while the SKU was empty. Now the SKU
// may be left empty and the product gets the catalog's next number, and «Save» pressed without the name or the tax
// category marks each one.
// Real hub, SaaS, Taxes and Inventory; the products made are removed.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cutLabels } from './field-labels';
import { fill, pickCombo, presentedDialog, productsReady, searchProducts, stamp } from './inventory-helpers';
import { expectRowShows } from './opened-row';
import { WINDOW_SIZES } from './screen';

const TEXTS = {
  en: {
    missing: 'Fill in this field.',
    sku: 'Leave it empty to number it automatically (10000, 10001…).',
    query: 'generic',
    option: /Product — generic/,
  },
  es: {
    missing: 'Rellena este campo.',
    sku: 'Déjalo vacío para numerarlo solo (10000, 10001…).',
    query: 'general',
    option: /Producto — general/,
  },
} as const;
type Lang = keyof typeof TEXTS;

const NAME = 'E2E No SKU';

test.afterAll(() => {
  const made = `select id from inventory_product where name like '${NAME}%'`;
  psql(`delete from inventory_stockmovement where product_id in (${made})`);
  psql(`delete from inventory_productcategory where product_id in (${made})`);
  psql(`delete from inventory_product where name like '${NAME}%'`);
});

async function newProductWithoutSku(page: Page, lang: Lang, size: (typeof WINDOW_SIZES)[number]): Promise<void> {
  const texts = TEXTS[lang];
  await productsReady(page);
  const form = await presentedDialog(page, 'inventory-product-form', () => shown(page).locator('[data-testid=inventory-products-add]').click());
  const missing = form.getByText(texts.missing);
  const save = form.locator('[data-testid=inventory-product-form-submit]');

  await expect(form.locator('[data-testid=inventory-product-sku] .helper-text')).toHaveText(texts.sku);
  expect(await cutLabels(form)).toEqual([]);
  await save.click();
  await expect(missing).toHaveCount(2);
  await expect(form.locator('[data-testid=inventory-product-name]').getByText(texts.missing)).toBeInViewport();
  await capture(page, `INVENTORY-F01-no-sku-${lang}-${size.label}`);

  const name = `${NAME} ${lang} ${size.label} ${stamp()}`;
  await fill(form, 'inventory-product-name', name);
  await expect(missing).toHaveCount(1);
  await fill(form, 'inventory-product-price', '4,50');
  await pickCombo(page, form.locator('[data-testid=inventory-product-tax]'), texts.query, texts.option);
  await expect(missing).toHaveCount(0);
  await save.click();
  await expect(form).toBeHidden();

  const [id, sku] = psql(`select id || ' ' || sku from inventory_product where name = '${name}' and not is_deleted`).trim().split(' ');
  expect(sku).toMatch(/^[1-9][0-9]{4,8}$/);
  await searchProducts(page, name);
  // The SKU in the row or, on a phone, under it.
  await expectRowShows(page, 'inventory-products', id, sku);
}

for (const size of WINDOW_SIZES) {
  const viewport = { width: size.width, height: size.height };

  test(`INVENTORY-F01 ${size.label} en: «Save» marks what is missing, and a product without SKU is numbered`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await login(page, A, '/inventory/products');
    await newProductWithoutSku(page, 'en', size);
  });

  test(`INVENTORY-F01 ${size.label} es: «Save» marks what is missing, and a product without SKU is numbered`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, viewport, '/inventory/products');
    await newProductWithoutSku(page, 'es', size);
    await context.close();
  });
}
