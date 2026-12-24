// A product whose tax category has no rule yet, in the fleet's three sizes, in Spanish, as the owner of `a`: the catalog of a
// new order lists it with «Falta su regla de impuestos» in the place of its price; asked for, it stays out of the order
// and its row says which rule is missing; once its rule is created it has its price and goes into the order. Its category
// is the run's own, so no other product changes.
// flow: SALES_ORDER-F02
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanSalesOrders, customerWithoutGroup, hook, orderPanel, shopFor } from './sales-order-helpers';
import { A } from './stack';
import { settled } from './still';

test.afterAll(() => {
  cleanSalesOrders();
  const own = "select id from tax_taxcategory where key like 'e2e.so%'";
  cleanInventory();
  psql(`delete from tax_taxrule where category_id in (${own})`);
  psql(`delete from tax_taxcategory where key like 'e2e.so%'`);
});

async function snap(page: Page, state: string): Promise<void> {
  await settled(page);
  expect(await horizontalOverflow(page), `${state}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, `APP-SALES-ORDER-F02-${state}`);
}

/** The catalog of a new order for the customer called `name`, searched for `text`. */
async function searchCatalog(page: Page, name: string, text: string): Promise<void> {
  await page.goto(`${A}/sales_order/new`);
  await hook(page, 'sales-order-customers-search').locator('input').fill(name);
  await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: name }).click();
  await hook(page, 'sales-order-products-tabs').locator('[title="Buscar en todo"]').click();
  await hook(page, 'sales-order-product-search').locator('input').fill(text);
}

for (const { width, height } of FLEET_SIZES) {
  const size = `${width}x${height}`;
  test(`a product without its tax rule is listed, says what is missing and is ordered once the rule is there, at ${size}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const { context, page } = await signedInSpanish(browser, { width, height }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const tag = `${width}-${Date.now().toString(36)}`;
    await shopFor(context, tag);
    const bar = await customerWithoutGroup(context, tag);
    const key = `e2e.so${tag.replace('-', '')}`;
    const category = `e2e Velas ${tag}`;
    const made = await api(context, A, 'POST', '/tax/categories', { key, name: category });
    expect(made.status, JSON.stringify(made.data)).toBeLessThan(300);
    const name = `e2e Vela aromática caja 12 uds ${tag}`;
    const candle = await createProduct(context, { name, sku: `E2E-SO-${tag}-VEL`.toUpperCase(), price: 1200, tax_category_key: key });
    const row = `sales-order-product-${candle.id}`;

    await searchCatalog(page, bar.name, tag);
    await expect(hook(page, `${row}-no-tax-rule`)).toHaveText('Falta su regla de impuestos');
    await expect(hook(page, row)).not.toContainText('€');
    await snap(page, `no-tax-rule-listed-${size}`);

    await hook(page, `${row}-quantity-plus`).click();
    await expect(hook(page, `${row}-refused`)).toContainText(
      `«${name}» no se puede añadir todavía: ninguna regla fiscal se aplica aquí a su categoría fiscal «${category}». Crea su regla en Impuestos › Reglas.`,
    );
    await expect(hook(page, `${row}-quantity-field`)).toHaveValue('0');
    await hook(page, `${row}-refused`).scrollIntoViewIfNeeded();
    await snap(page, `no-tax-rule-said-${size}`);

    const rule = await api(context, A, 'POST', '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '21' });
    expect(rule.status, JSON.stringify(rule.data)).toBeLessThan(300);
    await searchCatalog(page, bar.name, tag);
    await expect(hook(page, row).locator('.product-rows__price')).toContainText('€');
    await hook(page, `${row}-quantity-plus`).click();
    await expect(hook(await orderPanel(page), `sales-order-line-${candle.id}`)).toContainText(name);
    await context.close();
  });
}
