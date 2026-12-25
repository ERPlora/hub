// A figure that is not money, written with its thousands grouped, as in Spain: a customer's own number, a price list's
// quantity and a counted stock. «1.250,75» is saved as what it is; «1.250», which reads two ways, says so under its field
// and nothing is saved until it is clear. In Spanish, at a computer's, a tablet's and a phone's size.
// flow: CUSTOMER-F04, PRICING-F07, INVENTORY-F14, INVENTORY-F26
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cardOf, cleanUp, createCard, e2eName } from './customer-helpers';
import { api } from './hub-api';
import { cleanInventory, createProduct, fill, presentedDialog, productBySku, productsReady, searchProducts, stamp } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanPricing, newList, pick, ready, TAG } from './pricing-helpers';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';

const TWO_WAYS = 'Esta cifra se puede leer de dos maneras: «1.250» tanto puede ser 1250 como 1,25. Escribe una de las dos para que no haya duda.';

test.afterAll(() => {
  cleanUp();
  cleanPricing();
  cleanInventory();
});

async function inSpanish(
  browser: Browser,
  size: { width: number; height: number },
  address: string,
  run: (page: Page, context: BrowserContext) => Promise<void>,
): Promise<void> {
  const { context, page } = await signedInSpanish(browser, size, address);
  try {
    await saveSessionForTheSweep(context);
    await run(page, context);
  } finally {
    await context.close();
  }
}

/** Saves with «1.250» in `field`, sees both readings under it and captures them as `name`. */
async function asksWhichOne(page: Page, field: Locator, save: Locator, name: string): Promise<void> {
  await field.locator('input').fill('1.250');
  await save.click();
  const error = field.locator('.error-text');
  await expect(error).toHaveText(TWO_WAYS);
  await error.scrollIntoViewIfNeeded();
  await expect(error).toBeInViewport();
  await capture(page, name);
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`CUSTOMER-F04: a customer's own number keeps its thousands, and asks which one «1.250» is, at ${label}`, async ({ browser }) => {
    await inSpanish(browser, size, '/customer/customers', async (page, context) => {
      const created = await api<{ id: string }>(context, A, 'POST', '/customer/fields', { name: e2eName('Superficie'), field_type: 'number' });
      expect(created.status).toBe(201);
      const card = await createCard(context, { name: e2eName('Estudio') });
      const stored = async () =>
        ((await cardOf(context, card.id)).data as unknown as { custom_fields: { field_id: string; value: string }[] }).custom_fields.find(
          (field) => field.field_id === created.data.id,
        )?.value;
      await page.goto(`${A}/customer/customers/${card.id}`);
      await shown(page).locator('[data-testid=customer-detail-edit]').click();
      const form = shown(page).locator('[data-testid=customer-edit-form]');
      const field = form.locator(`ion-input[data-testid=customer-form-field-${created.data.id}]`);
      const save = form.locator('[data-testid=customer-edit-save]');
      await asksWhichOne(page, field, save, `customer-two-ways-${label}`);
      expect(await stored()).toBe('');
      await field.locator('input').fill('1.250,75');
      await save.click();
      await expect(form).toHaveCount(0);
      expect(await stored()).toBe('1250.75');
    });
  });

  test(`PRICING-F07: a price from «1.250» units asks which one it is before it is saved, at ${label}`, async ({ browser }) => {
    await inSpanish(browser, size, '/pricing/lists', async (page, context) => {
      const s = stamp();
      const list = await newList(page, s, 'MILES');
      const name = `${TAG} Tornillo ${s}`;
      await createProduct(context, { name, sku: `E2E-MILES-${s}`, price: 1000 });
      await page.goto(`${A}/pricing/lists/${list.id}`);
      await ready(page, 'pricing-items');
      await shown(page).locator('[data-testid=pricing-items-add]').click();
      const form = page.locator('ion-modal[data-testid=pricing-item-form]');
      await pick(page, 'pricing-item-form-article', `E2E-MILES-${s}`, name);
      await form.locator('[data-testid=pricing-item-form-price] input').fill('8,50');
      const field = form.locator('[data-testid=pricing-item-form-min_quantity]');
      const save = form.locator('[data-testid=pricing-item-form-submit]');
      const quantities = () => psql(`select min_quantity from pricing_priceitem where price_list_id = '${list.id}'`);
      await asksWhichOne(page, field, save, `pricing-two-ways-${label}`);
      expect(quantities()).toBe('');
      await field.locator('input').fill('1250');
      await save.click();
      await expect(form).toBeHidden();
      expect(quantities()).toBe('1250.000');
    });
  });

  test(`INVENTORY-F26: a count of «1.250» kilos asks which one it is before it is saved, at ${label}`, async ({ browser }) => {
    await inSpanish(browser, size, '/inventory/products', async (page, context) => {
      const sku = `E2E-HARINA-${stamp()}`;
      const flour = await createProduct(context, { name: 'E2E Harina', sku, price: 90, unit: 'kg', initial_stock: '5' });
      await productsReady(page);
      await searchProducts(page, sku);
      const form = await presentedDialog(page, 'inventory-stock-form', () => rowAction(page, 'inventory-products', flour.id, 'count'));
      const save = form.locator('[data-testid=inventory-stock-form-submit]');
      await fill(form, 'inventory-stock-reason', 'Recuento e2e');
      await asksWhichOne(page, form.locator('[data-testid=inventory-stock-qty]'), save, `inventory-two-ways-${label}`);
      expect((await productBySku(context, sku)).stock).toBe('5.000');
      await fill(form, 'inventory-stock-qty', '1.250,5');
      await save.click();
      await expect(form).toBeHidden();
      expect((await productBySku(context, sku)).stock).toBe('1250.500');
    });
  });
}
