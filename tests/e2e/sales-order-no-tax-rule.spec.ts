// A product whose tax category has no rule here yet, in the catalog of an order being taken, in the three viewports (390,
// 834 and 1440 wide), as the owner of `a`, in Spanish: the business's own category «e2e Sin regla» has no rule, so its
// product comes out without price nor boxes and its row says that its rule is missing in Taxes › Rules, while the lager
// beside it can be ordered as always. Every row carries the run's tag; the orders, the flowers and their tax category go
// away after the file.
// flow: SALES_ORDER-F02
import { type BrowserContext, expect, test } from '@playwright/test';

import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, ownTaxCategories, pickBar, searchTheRun, type Shop, shopFor, snapOrder } from './sales-order-helpers';
import { A } from './stack';

test.afterAll(() => {
  cleanSalesOrders();
});
ownTaxCategories();

/** A product of an own tax category of the business without any rule. */
async function withoutRule(context: BrowserContext, shop: Shop): Promise<{ id: string; name: string }> {
  const key = `e2e.norule_${shop.tag.replace(/[^a-z0-9]/g, '_')}`;
  const category = await api(context, A, 'POST', '/tax/categories', { key, name: `e2e Sin regla ${shop.tag}` });
  expect([200, 201], JSON.stringify(category.data)).toContain(category.status);
  const made = await api<{ id: string; name: string }>(context, A, 'POST', '/inventory/products', {
    name: `e2e Flores ${shop.tag}`,
    sku: `E2E-SO-${shop.tag}-FLO`.toUpperCase(),
    price: 900,
    tax_category_key: key,
    initial_stock: '40',
  });
  expect([200, 201], JSON.stringify(made.data)).toContain(made.status);
  return made.data;
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a product without its tax rule is listed without price and says which rule is missing, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `nor-${width}-${Date.now().toString(36)}`);
    const flowers = await withoutRule(context, shop);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);
    await searchTheRun(page, shop);

    const row = hook(page, `sales-order-product-${flowers.id}`);
    await expect(row).toContainText(`«${flowers.name}» no se puede pedir todavía`);
    await expect(row).toContainText('Crea su regla en Impuestos › Reglas.');
    await expect(hook(page, `sales-order-product-${flowers.id}-quantity-field`)).toHaveCount(0);
    await expect(hook(page, `sales-order-product-${shop.beer.id}-quantity-field`)).toBeVisible();
    await row.scrollIntoViewIfNeeded();
    await snapOrder(page, `F02-no-tax-rule-${width}`);
    await context.close();
  });
}
