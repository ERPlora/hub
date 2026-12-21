// flow: SALE-F04, SALE-F34
// In English the customer's proof of purchase has one name: the charge sheet's button, the notes under it when the
// sale goes out as an invoice or passes the limit, and the default document of the settings all say «Receipt».
import { expect, type Locator, type Page, test } from '@playwright/test';

import { login, saveSessionForTheSweep } from './login';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { shown } from './page-on-view';
import { capturedFitting, THREE_SIZES } from './screen';
import { stamp } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
let coffee: Product;
let watch: Product;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/sale/pos');
  coffee = await createProduct(context, { name: `E2E Coffee ${RUN}`, sku: `E2E-WORD-C-${RUN}`, price: 150 });
  watch = await createProduct(context, { name: `E2E Watch ${RUN}`, sku: `E2E-WORD-W-${RUN}`, price: 400000 });
  await context.close();
});

test.afterAll(() => cleanInventory());

async function inEnglish(page: Page, path: string): Promise<void> {
  await page.setViewportSize(THREE_SIZES[2]);
  await login(page, A, path);
  await page.context().addCookies([{ name: 'django_language', value: 'en', domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`${A}${path}`);
  await expect(page.locator('html')).toHaveAttribute('lang', /^en/);
}

async function seenAtEachSize(page: Page, what: Locator, name: string): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await what.scrollIntoViewIfNeeded();
    await expect(what).toBeInViewport();
    const label = `${size.width}x${size.height}`;
    await capturedFitting(page, `${name}-${label}`, label);
  }
}

async function chargeSheetOf(page: Page, product: Product) {
  await inEnglish(page, '/sale/pos');
  await shown(page).locator('[data-testid=pos-search-trigger]').click();
  const search = page.locator('[data-testid=pos-search]');
  await search.locator('input').fill(product.sku);
  await search.locator(`[data-testid=pos-search-${product.id}]`).click();
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  return sheet;
}

test('SALE-F04: the note of an invoice names the receipt as its button', async ({ page }) => {
  const sheet = await chargeSheetOf(page, coffee);
  await expect(sheet.locator('[data-testid=sale-checkout-doc-ticket]')).toHaveText('Receipt');
  await sheet.locator('[data-testid=sale-checkout-doc-invoice]').click();
  await sheet.locator('[data-testid=sale-checkout-recipient-name] input').fill('Talleres Pérez SL');
  await sheet.locator('[data-testid=sale-checkout-recipient-tax-id] input').fill('B12345674');
  await sheet.locator('[data-testid=sale-checkout-recipient-address] input').fill('Calle Luna 3, Madrid');
  const note = sheet.locator('[data-testid=sale-checkout-recipient]');
  await expect(note).toContainText('so the document is a full invoice instead of a receipt.');
  await seenAtEachSize(page, note, 'SALE-F04-receipt-word-invoice');
});

test('SALE-F04: over the limit, the sale cannot be a receipt', async ({ page }) => {
  const sheet = await chargeSheetOf(page, watch);
  const note = sheet.locator('[data-testid=sale-checkout-recipient]');
  await expect(note).toContainText('This sale cannot be a receipt');
  await seenAtEachSize(page, note, 'SALE-F04-receipt-word-limit');
});

test('SALE-F34: the default document of the settings is a receipt or an invoice', async ({ page, context }) => {
  await inEnglish(page, '/sale/settings');
  await saveSessionForTheSweep(context);
  const field = shown(page).locator('[data-testid=sale-settings-field-default_document_type]');
  await expect(field.locator('ion-select-option')).toHaveText(['Receipt', 'Invoice']);
  await seenAtEachSize(page, field, 'SALE-F34-receipt-word');
});
