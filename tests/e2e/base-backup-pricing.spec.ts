// flow: BASE-F35, BASE-F36, BASE-F31 — a backup of the business takes its price lists and discount rules, on hub `a`: in
// Settings › Data › Export, Price Lists shows its parts «Price lists» and «Discount rules» once its data is ticked, never
// «Its data does not travel in the file». The file downloaded carries the spec's list with its price for the spec's
// product by its code, and its rule; with both deleted, loading the file back from Import brings them back. Each screen
// in the three sizes, and in Spanish. Its data are named `E2E Copy …` / `E2E-PCOPY-…`, and `afterAll` deletes exactly
// them, and turns Price Lists off again if the run turned it on.
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { importBack, rowsIn, snap } from './backup-file';
import { A, api, ARTIFACTS, hostPage, psql, shown, signedInSpanish, testid, turnOffTurnedOn, turnOnMissing } from './helpers';
import { THREE_SIZES } from './screen';

test.use({ actionTimeout: 30_000 });

const STAMP = Date.now().toString(36).toUpperCase();
const SKU = `E2E-PCOPY-${STAMP}`;
const PRODUCT = `E2E Copy Croissant ${STAMP}`;
const PARTS = {
  en: { 'pricing.price_list': 'Price lists', 'pricing.rule': 'Discount rules' },
  es: { 'pricing.price_list': 'Tarifas', 'pricing.rule': 'Reglas de descuento' },
} as const;

interface Row {
  id: string;
  code: string;
  name: string;
  item_count?: number;
  product_name?: string | null;
}
interface Listed {
  rows: Row[];
}

const turnedOn: string[] = [];
let owner: { context: BrowserContext; page: Page } | undefined;

function cleanUp(): void {
  psql(
    [
      "delete from pricing_priceitem where price_list_id in (select id from pricing_pricelist where code like 'E2E-PCOPY-%')",
      "delete from pricing_pricelist where code like 'E2E-PCOPY-%'",
      "delete from pricing_discountrule where code like 'E2E-PCOPY-%'",
      "delete from inventory_stockmovement where product_id in (select id from inventory_product where sku like 'E2E-PCOPY-%')",
      "delete from inventory_product where sku like 'E2E-PCOPY-%'",
    ].join('; '),
  );
}

async function ours(context: BrowserContext, path: string, code: string): Promise<Row | undefined> {
  const page = await api<Listed>(context, A, 'GET', `${path}?status=all&search=${encodeURIComponent(code)}&limit=100`);
  expect(page.status).toBe(200);
  return page.data.rows.find((row) => row.code === code);
}

/** A price list of the size's own with the croissant's price in it, and a rule that takes 10 % off the croissant. */
async function make(context: BrowserContext, code: string): Promise<void> {
  const list = await api(context, A, 'POST', '/pricing/price_lists', { code, name: `E2E Copy Terrace ${code}` });
  expect(list.status, JSON.stringify(list.data)).toBe(201);
  const price = await api(context, A, 'POST', '/pricing/price_items', { price_list: code, product: SKU, price: 180 });
  expect(price.status, JSON.stringify(price.data)).toBe(201);
  const rule = await api(context, A, 'POST', '/pricing/rules', {
    code, name: `E2E Copy Croissant off ${code}`, rule_type: 'percent', percent: '10', applies_to: 'product', product: SKU,
  });
  expect(rule.status, JSON.stringify(rule.data)).toBe(201);
}

/** Settings › Data › Export with Price Lists' data ticked: its two parts, with their rows. */
async function pricingParts(page: Page, language: 'en' | 'es'): Promise<void> {
  await page.goto(`${A}/settings?data=export#data`);
  const row = shown(page).locator('[data-testid="export-app"][data-id="pricing"]');
  await row.scrollIntoViewIfNeeded();
  await expect(row).not.toContainText(language === 'en' ? 'Its data does not travel in the file' : 'Sus datos no viajan en el archivo');
  await testid(page, 'export-data-pricing').click();
  for (const [part, label] of Object.entries(PARTS[language])) {
    await expect(shown(page).locator(`[data-testid="export-table-${part}"]`)).toContainText(`${label} ·`);
  }
  await shown(page).locator('[data-testid="export-table-pricing.rule"]').scrollIntoViewIfNeeded();
}

test.beforeAll(async ({ browser }) => {
  cleanUp();
  owner = await hostPage(browser, A, { next: '/settings#data', viewport: { width: 1440, height: 900 } });
  await turnOnMissing(owner.context, A, ['pricing'], turnedOn);
  const product = await api(owner.context, A, 'POST', '/inventory/products', { name: PRODUCT, sku: SKU, price: 250, tax_category_key: 'restaurant.food' });
  expect(product.status, JSON.stringify(product.data)).toBe(201);
});

test.afterAll(async () => {
  try {
    cleanUp();
    if (owner) await turnOffTurnedOn(owner.context, A, turnedOn);
  } finally {
    await owner?.context.close();
  }
});

for (const size of THREE_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`a backup takes the price lists and the discount rules and brings them back at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const code = `${SKU}-${size.width}`;
    const { context, page } = await hostPage(browser, A, { viewport: size, next: '/settings#data' });
    await make(context, code);
    await pricingParts(page, 'en');
    await snap(page, `BASE-F36-backup-pricing-${label}`);

    const [download] = await Promise.all([page.waitForEvent('download'), testid(page, 'export-submit').click()]);
    const saved = join(ARTIFACTS, `backup-pricing-${label}-${download.suggestedFilename()}`);
    await download.saveAs(saved);
    expect(rowsIn(saved, 'pricing.price_list')).toContainEqual(
      expect.objectContaining({ code, prices: [{ product: SKU, min_quantity: '1.000', price: 180 }] }),
    );
    expect(rowsIn(saved, 'pricing.rule')).toContainEqual(expect.objectContaining({ code, product: SKU, percent: '10.00' }));

    expect((await api(context, A, 'POST', '/pricing/price_lists/delete', { price_list: code })).status).toBe(200);
    expect((await api(context, A, 'POST', '/pricing/rules/delete', { rule: code })).status).toBe(200);
    await importBack(page, saved);
    const loaded = shown(page).locator('[data-testid="report-app"][data-id="pricing"]');
    await expect(loaded.locator('[data-testid="report-app-status"]')).toContainText('Applied');
    await loaded.scrollIntoViewIfNeeded();
    await snap(page, `BASE-F31-backup-pricing-back-${label}`);

    const [list, rule] = [await ours(context, '/pricing/price_lists', code), await ours(context, '/pricing/rules', code)];
    expect([list?.item_count, rule?.product_name]).toEqual([1, PRODUCT]);
    await context.close();
  });

  test(`in Spanish, Price Lists' parts say «Tarifas» and «Reglas de descuento» at ${label}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, size, '/settings#data');
    await pricingParts(page, 'es');
    await snap(page, `BASE-F36-backup-pricing-es-${label}`);
    await context.close();
  });
}
