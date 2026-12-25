// flow: INVENTORY-F01 INVENTORY-F06 INVENTORY-F13 INVENTORY-F15
// The answer of a write of Inventory lost on its way in Chrome (hub#4538), the connection cut after the server did it:
// goods received, stock written off, a new product without a SKU and a new category. The window says that it could not be
// confirmed, and pressing again closes it with what the first try made: the stock moves once, and there is one product
// and one category with that name. Everything is named «E2E …» and removed after.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { cleanInventory, createProduct, dialog, fill, pickCombo, productBySku, stamp } from './inventory-helpers';
import { loseTheAnswer } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { capturedAtSizes, ownerPage, REVIEW_SIZES, rowAction } from './service-helpers';

test.afterAll(cleanInventory);

/** `window` sent with its answer lost: it says `said` and keeps its button in view at every size; sent again, it closes. */
async function sentTwice(page: Page, window: Locator, testid: string, lost: { path: string; status: number; said: string }): Promise<void> {
  const submit = window.locator(`[data-testid=${testid}-submit]`);
  const answer = await loseTheAnswer(page, lost.path);
  await submit.click();
  await expect(window.locator(`[data-testid=${testid}-error]`)).toHaveText(lost.said);
  expect(answer().status).toBe(lost.status);
  await capturedAtSizes(page, `lost-answer${lost.path.replaceAll('/', '-')}`, REVIEW_SIZES, () => expect(submit).toBeInViewport());
  await submit.click();
  await expect(window).toBeHidden();
}

/** A product with 48 units, on view in the products list. */
async function stocked(context: BrowserContext, page: Page): Promise<{ id: string; sku: string }> {
  const sku = `E2E-LOST-${stamp()}`;
  const made = await createProduct(context, { name: `E2E Lost ${sku}`, sku, initial_stock: '48' });
  await shown(page).locator('[data-testid=inventory-products-search] input').fill(sku);
  return { id: made.id, sku };
}

test('INVENTORY-F13: «Record receipt» after a lost answer brings the goods in once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/inventory/products');
  try {
    const { id, sku } = await stocked(context, page);
    await rowAction(page, 'inventory-products', id, 'receive');
    const window = dialog(page, 'inventory-stock-form');
    await fill(window, 'inventory-stock-qty', '10');
    await sentTwice(page, window, 'inventory-stock-form', {
      path: '/inventory/stock/receive',
      status: 200,
      said: 'We couldn’t confirm whether the goods were received. Recording them again won’t bring them in twice.',
    });
    expect(Number((await productBySku(context, sku)).stock)).toBe(58);
    expect(psql(`select count(*) from inventory_stockmovement where product_id = '${id}' and movement_type = 'reception'`)).toBe('1');
  } finally {
    await context.close();
  }
});

test('INVENTORY-F15: «Write off» after a lost answer takes the units out once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/inventory/products');
  try {
    const { id, sku } = await stocked(context, page);
    await rowAction(page, 'inventory-products', id, 'write_off');
    const window = dialog(page, 'inventory-stock-form');
    await fill(window, 'inventory-stock-qty', '2');
    await fill(window, 'inventory-stock-reason', 'E2E broken');
    await sentTwice(page, window, 'inventory-stock-form', {
      path: '/inventory/stock/write_off',
      status: 200,
      said: 'We couldn’t confirm whether the stock was written off. Writing it off again won’t take it out twice.',
    });
    expect(Number((await productBySku(context, sku)).stock)).toBe(46);
  } finally {
    await context.close();
  }
});

test('INVENTORY-F01: «Save» after a lost answer leaves one product without a SKU of its own', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/inventory/products');
  const name = `E2E Lost product ${stamp()}`;
  try {
    await shown(page).locator('[data-testid=inventory-products-add]').click();
    const window = dialog(page, 'inventory-product-form');
    await fill(window, 'inventory-product-name', name);
    await fill(window, 'inventory-product-price', '4.50');
    await pickCombo(page, window.locator('[data-testid=inventory-product-tax]'), 'generic', /Product — generic/);
    await sentTwice(page, window, 'inventory-product-form', {
      path: '/inventory/products',
      status: 201,
      said: 'We couldn’t confirm whether the product was created. Saving again won’t create it twice.',
    });
    expect(psql(`select count(*) from inventory_product where name = '${name}'`)).toBe('1');
  } finally {
    // Its number becomes a SKU that `cleanInventory` knows as a spec's.
    psql(`update inventory_product set sku = 'E2E-' || id where name = '${name}'`);
    await context.close();
  }
});

test('INVENTORY-F06: «Save» after a lost answer leaves one category', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/inventory/categories');
  try {
    const name = `E2E Lost category ${stamp()}`;
    await shown(page).locator('[data-testid=inventory-categories-add]').click();
    const window = dialog(page, 'inventory-category-form');
    await fill(window, 'inventory-category-name', name);
    await sentTwice(page, window, 'inventory-category-form', {
      path: '/inventory/categories',
      status: 201,
      said: 'We couldn’t confirm whether the category was created. Saving again won’t create it twice.',
    });
    expect(psql(`select count(*) from inventory_category where name = '${name}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
