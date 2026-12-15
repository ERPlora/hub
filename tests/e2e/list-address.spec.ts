// A list keeps what the person sees in the address (the DataTable's `route-query`): Inventory → Products searched and
// filtered comes back as it was left after a reload and when its link is opened in another tab, at 1280, 820 and 390.
// Opening the filters adds an entry that Back closes, without leaving the list. Price Lists opens on its active ones:
// with that filter taken away, a reload does not bring it back. Every DataTable of the Hub has it
// (base/frontend/list-address.test.ts); this is the one the browser walks.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanInventory, createProduct, productRowById, productsReady, searchProducts, stamp } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

test.afterAll(() => {
  cleanInventory();
});

const SIZES = [
  { label: '1280', width: 1280, height: 860 },
  { label: '820', width: 820, height: 1180 },
  { label: '390', width: 390, height: 844 },
];

const hook = (page: Page, id: string) => shown(page).locator(`[data-testid=inventory-products-${id}]`);

/** The products list as it was left: the search in its box, one filter counted, the dear product and not the cheap one. */
async function expectAsLeft(page: Page, run: string, dear: string, cheap: string): Promise<void> {
  await productsReady(page);
  await expect(hook(page, 'search').locator('input')).toHaveValue(run);
  await expect(hook(page, 'filters-count')).toHaveText('1');
  await expect(productRowById(page, dear)).toBeVisible();
  await expect(productRowById(page, cheap)).toHaveCount(0);
}

test('a searched and filtered list comes back as it was after a reload and from its link, and Back closes its filters', async ({ page, context }) => {
  const run = stamp();
  await login(page, A, '/inventory/products');
  const cheap = await createProduct(context, { name: `E2E Address Cheap ${run}`, sku: `E2E-ADR-C-${run}`, price: 220 });
  const dear = await createProduct(context, { name: `E2E Address Dear ${run}`, sku: `E2E-ADR-D-${run}`, price: 1500 });
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${A}/inventory/products`);
    await productsReady(page);
    await searchProducts(page, run);
    await expect(productRowById(page, cheap.id)).toBeVisible();
    await hook(page, 'filters-toggle').click();
    await expect(page).toHaveURL(/[?&]modal=filters\b/);
    await hook(page, 'filters-panel').locator('[data-testid=inventory-products-filter-price_min] input').fill('10');
    await hook(page, 'filters-apply').click();
    await expect(hook(page, 'filters-panel')).toBeHidden();
    await expect(page).toHaveURL(new RegExp(`[?&]search=${run}\\b`));
    await expect(page).toHaveURL(/[?&]price_min=10\b/);
    await expect(page).not.toHaveURL(/modal=/);
    await expectAsLeft(page, run, dear.id, cheap.id);

    await page.reload();
    await expectAsLeft(page, run, dear.id, cheap.id);
    await capture(page, `LIST-ADDRESS-reloaded-${size.label}`);

    const shared = await context.newPage();
    await shared.setViewportSize({ width: size.width, height: size.height });
    await shared.goto(page.url());
    await expectAsLeft(shared, run, dear.id, cheap.id);
    await shared.close();

    // The filters are a step of the history: Back closes them and stays on the list, as it was.
    await hook(page, 'filters-toggle').click();
    await expect(hook(page, 'filters-panel')).toBeVisible();
    await page.goBack();
    await expect(hook(page, 'filters-panel')).toBeHidden();
    await expect(page).toHaveURL(/\/inventory\/products\?/);
    await expectAsLeft(page, run, dear.id, cheap.id);
  }
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
});

test('a list that starts filtered remembers on a reload that the person took that filter away', async ({ page }) => {
  await login(page, A, '/pricing/lists');
  const lists = (id: string) => shown(page).locator(`[data-testid=pricing-lists-${id}]`);
  await expect(lists('filters-count')).toHaveText('1');
  await expect(page).not.toHaveURL(/status=/);
  await lists('filters-toggle').click();
  await lists('filters-clear').click();
  await lists('filters-close').click();
  await expect(lists('filters-panel')).toBeHidden();
  await expect(lists('filters-count')).toHaveCount(0);
  await expect(page).toHaveURL(/[?&]status=(&|$)/);

  await page.reload();
  await expect(lists('filters-toggle')).toBeVisible();
  await expect(lists('filters-count')).toHaveCount(0);
  // The discounts, the screen's other tab, start filtered on their own: the lists' choice stays with the lists.
  await shown(page).getByTestId('pricing-view-rules').click();
  await expect(page).toHaveURL(/\/pricing\/lists\?view=rules$/);
  await expect(shown(page).locator('[data-testid=pricing-rules-filters-count]')).toHaveText('1');
});
