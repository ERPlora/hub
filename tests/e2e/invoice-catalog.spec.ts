// Items taken from the catalog in Chrome (apps/invoice/WORKBOOK.md, INVOICE-F47): on the sheet of a new quote, «Add from
// the catalog» opens a search of the products of Inventory and the services of Services; a product and a service found
// by part of their name enter as items with their price without tax and their rate, the saved quote keeps where each one
// came from, and so does the invoice it is converted into, whose sheet offers the same button. A service whose tax
// category has no rule is listed too and, chosen, the search says what is missing. Each step is captured in
// the three sizes. What is typed right after a choice or an Escape stays in the search and finds the next item. What the
// run makes is deleted after, and the apps it had to turn on are turned off again.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanUp as cleanCards, createCard, pickCustomer } from './customer-helpers';
import { cleanInvoices, convertQuote, deleteQuotes, flowShots, pickInMenu, readyToInvoice } from './invoice-helpers';
import { cleanInventory, createProduct, GENERIC, stamp } from './inventory-helpers';
import { cleanUp as cleanServices, post, TAG } from './service-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Catálogo ${RUN}`;
const PAINT = `E2E Pintura plástica ${RUN}`;
const LABOUR = `${TAG} Horas de pintor ${RUN}`;
const ADVICE = `${TAG} Asesoría ${RUN}`;
const NO_RULE_CATEGORY = `e2e Sin regla ${RUN}`;
const NO_RULE_KEY = `e2e.norule${RUN}`.toLowerCase();

interface Offered {
  id: string;
  description: string;
  unit_price: number;
  tax_rate: string;
}

interface CatalogLine {
  kind: string;
  description: string;
  product_id: string | null;
  service_id: string | null;
  tax_category_key: string;
}

const turnedOn: string[] = [];
let card: { id: string; name: string };
let paint: Offered;
let labour: Offered;

/** What the catalog offers for `name`: the item the sheet should get, as the server prices it. */
async function offered(context: BrowserContext, name: string): Promise<Offered> {
  const found = await api<{ rows: Offered[] }>(context, A, 'GET', `/invoice/catalog_items?search=${encodeURIComponent(name)}`);
  expect(found.status, JSON.stringify(found.data)).toBe(200);
  expect(found.data.rows.map((row) => row.description)).toEqual([name]);
  return found.data.rows[0];
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  await turnOnMissing(context, A, ['inventory', 'service'], turnedOn);
  card = await createCard(context, { name: CUSTOMER, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' });
  await createProduct(context, { name: PAINT, sku: `E2E-CAT-${RUN}`, price: 1210, tax_category_key: GENERIC });
  await post(context, '/service/services', { name: LABOUR, price: 4840, duration_minutes: 60, tax_category_key: 'service.generic' });
  paint = await offered(context, PAINT);
  labour = await offered(context, LABOUR);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  cleanCards();
  cleanInventory();
  cleanServices();
  psql(`delete from tax_taxcategory where key = '${NO_RULE_KEY}'`);
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/quotes');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The price a person reads in the row: the catalog's, without tax, as typed in English, with both decimals. */
const typedPrice = (item: Offered): string => (item.unit_price / 100).toFixed(2);

/** The table's buttons and the search open under them, in sight. */
async function searchOpen(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=sheet-catalog]').scrollIntoViewIfNeeded();
  await expect(shown(page).locator('[data-testid=sheet-add-catalog]')).toBeInViewport();
  await expect(shown(page).locator('[data-testid=sheet-catalog] input')).toBeInViewport();
}

const OPTIONS = '[data-testid^="sheet-catalog-option-"]';

/** The search as it opens at this size, with the catalog listed: a list left open by another size is closed first. */
async function listed(page: Page): Promise<void> {
  const input = shown(page).locator('[data-testid=sheet-catalog] input');
  if (await page.locator(OPTIONS).count()) await input.press('Escape');
  await expect(page.locator(OPTIONS)).toHaveCount(0);
  await searchOpen(page);
  await input.click();
  await expect(page.locator(OPTIONS).first()).toBeInViewport();
}

async function linesOf(page: Page, path: string): Promise<CatalogLine[]> {
  const read = await api<{ lines: CatalogLine[] }>(page.context(), A, 'GET', path);
  expect(read.status, JSON.stringify(read.data)).toBe(200);
  return read.data.lines.filter((line) => line.kind === 'item');
}

/** Takes `item` from the catalog by part of its name, typed where the focus already is: it becomes the row `uid`, priced
 *  as the catalog says, and the search stays open for the next one. */
async function take(page: Page, sheet: Locator, query: string, item: Offered, uid: number): Promise<void> {
  await sheet.locator('[data-testid=sheet-catalog] input').fill(query);
  const options = page.locator(OPTIONS);
  await options.filter({ hasText: item.description }).first().click();
  await expect(options).toHaveCount(0);
  await expect(sheet.locator('[data-testid=sheet-catalog] input')).toHaveValue('');
  await expect(sheet.locator(`[data-testid=sheet-row-${uid}-description]`)).toHaveValue(item.description);
  await expect(sheet.locator(`[data-testid=sheet-row-${uid}-qty]`)).toHaveValue('1');
  await expect(sheet.locator(`[data-testid=sheet-row-${uid}-price]`)).toHaveValue(typedPrice(item));
  await expect(sheet.locator(`[data-testid=sheet-row-${uid}-rate]`)).toHaveValue(String(Number(item.tax_rate)));
}

test('INVOICE-F47: a product and a service of the catalog go on a quote and stay with its invoice', async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await saveSessionForTheSweep(page.context());
  await shown(page).locator('[data-testid=quote-list-add]').click();
  await page.waitForURL(/\/invoice\/quotes\/new$/);
  const sheet = shown(page);
  await pickCustomer(page, sheet, card);

  // The blank item goes: everything on this quote comes from the catalog.
  await pickInMenu(page, sheet.locator('[data-testid=sheet-row-1-more]'), 'sheet-row-1-menu', 'remove');
  await expect(sheet.locator('[data-testid=sheet-row-1]')).toHaveCount(0);

  await expect(page.getByText('Row removed')).toBeHidden({ timeout: 15_000 });

  // The icon opens the search under the table; a product and a service are found by part of their name.
  await sheet.locator('[data-testid=sheet-add-catalog]').click();
  await expect(sheet.locator('[data-testid=sheet-catalog] input')).toBeFocused();
  await expect(page.locator(`[data-testid=sheet-catalog-option-${paint.id}]`)).toBeVisible();
  await flowShots(page, 'F47-1-search', listed);
  await sheet.locator('[data-testid=sheet-catalog] input').press('Escape');
  await expect(page.locator(OPTIONS)).toHaveCount(0);
  await take(page, sheet, `plástica ${RUN}`, paint, 1);
  await take(page, sheet, `pintor ${RUN}`, labour, 2);
  await flowShots(page, 'F47-2-quote-items', searchOpen);

  // Saved, each item names the product or the service it came from and its tax category.
  await sheet.locator('[data-testid=quote-sheet-save]').click();
  await page.waitForURL(/\/invoice\/quotes\/[0-9a-f-]{36}$/);
  const quoteId = page.url().split('/').at(-1) ?? '';
  const quoted = await linesOf(page, `/invoice/quotes/detail?quote_id=${quoteId}`);
  expect(quoted.map((line) => [line.description, line.product_id, line.service_id, line.tax_category_key])).toEqual([
    [PAINT, paint.id, null, GENERIC],
    [LABOUR, null, labour.id, 'service.generic'],
  ]);

  // Accepted and converted: the invoice's sheet offers the same button, and its items keep where they came from.
  expect((await api(page.context(), A, 'POST', '/invoice/quotes/accept', { quote_id: quoteId })).status).toBe(200);
  await page.reload();
  await expect(shown(page).locator('[data-testid=quote-sheet-convert]')).toBeVisible();
  const invoiceId = await convertQuote(page, 'B12345674', async (invoiceSheet) => {
    await expect(invoiceSheet.locator('[data-testid=sheet-row-1-description]')).toHaveValue(PAINT);
    await expect(invoiceSheet.locator('[data-testid=sheet-add-catalog]')).toBeVisible();
    await flowShots(page, 'F47-3-invoice-sheet', async (p) => {
      const button = shown(p).locator('[data-testid=sheet-add-catalog]');
      await button.scrollIntoViewIfNeeded();
      await expect(button).toBeInViewport();
    });
  });
  const invoiced = await linesOf(page, `/invoice/invoices/detail?invoice_id=${invoiceId}`);
  expect(invoiced.map((line) => [line.description, line.product_id, line.service_id])).toEqual([
    [PAINT, paint.id, null],
    [LABOUR, null, labour.id],
  ]);
});

/** «New quote» from the list, with the search of its catalog open and the focus in it. */
async function searchOnNewQuote(page: Page): Promise<{ sheet: Locator; input: Locator }> {
  await shown(page).locator('[data-testid=quote-list-add]').click();
  await page.waitForURL(/\/invoice\/quotes\/new$/);
  const sheet = shown(page);
  await sheet.locator('[data-testid=sheet-add-catalog]').click();
  const input = sheet.locator('[data-testid=sheet-catalog] input');
  await expect(input).toBeFocused();
  return { sheet, input };
}

const SIZES = [{ width: 1440, height: 900 }, { width: 820, height: 1180 }, { width: 375, height: 667 }];

/** The page captured in each of `SIZES` once `ready` says it painted, the file named by `name` and the size. */
async function inEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await ready();
    await capture(page, `APP-INVOICE-F47-${name}-${size.width}x${size.height}`);
  }
}

test('INVOICE-F47: a service whose tax category has no rule is found and says what is missing instead of going on the quote', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  await post(page.context(), '/tax/categories', { key: NO_RULE_KEY, name: NO_RULE_CATEGORY });
  const advice = await post<{ id: string }>(page.context(), '/service/services', { name: ADVICE, price: 4840, duration_minutes: 60, tax_category_key: NO_RULE_KEY });
  const { sheet, input } = await searchOnNewQuote(page);
  const option = page.locator(`[data-testid=sheet-catalog-option-${advice.id}]`);
  await expect(page.locator(OPTIONS).first()).toBeVisible();
  const missing = sheet.getByText(`“${ADVICE}” cannot be added yet: no tax rule applies to its tax category “${NO_RULE_CATEGORY}” here. Create its rule in Taxes › Rules.`);

  await inEachSize(page, 'no-rule-listed', async () => {
    await listed(page);
    await input.fill(`asesoría ${RUN}`);
    await expect(option).toContainText('Tax rule missing · Service');
    await expect(option).toBeInViewport();
  });
  await option.click();
  await expect(page.locator(OPTIONS)).toHaveCount(0);
  await expect(input).toHaveValue('');
  await inEachSize(page, 'no-rule-said', async () => {
    await missing.scrollIntoViewIfNeeded();
    await expect(missing).toBeInViewport();
  });
  // Only the sheet's blank item is there; the next search takes the notice away and its item goes on the quote.
  await expect(sheet.locator('[data-testid=sheet-row-2]')).toHaveCount(0);
  await input.fill(`pintor ${RUN}`);
  await expect(missing).toHaveCount(0);
  await page.locator(`[data-testid=sheet-catalog-option-${labour.id}]`).click();
  await expect(sheet.locator('[data-testid=sheet-row-2-description]')).toHaveValue(LABOUR);
});

/** A person's typing pace, in ms between keys. */
const PACE = 80;

// Someone adding several items types the next one at once: the list just closed takes about 300 ms to leave the screen,
// and what is typed meanwhile opens the next search, which that old list must not close.
for (const size of SIZES) {
  test(`INVOICE-F47: what is typed right after a choice or an Escape stays and searches (${size.width}x${size.height})`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await login(page, A, '/invoice/quotes');
    const { sheet, input } = await searchOnNewQuote(page);
    const offering = (item: Offered): Locator => page.locator(OPTIONS).filter({ hasText: item.description });
    async function typeNext(query: string, item: Offered): Promise<void> {
      await input.pressSequentially(query, { delay: PACE });
      await expect(input).toHaveValue(query);
      await expect(offering(item)).toBeVisible();
    }

    await typeNext(`plástica ${RUN}`, paint);
    await input.press('Enter');
    await typeNext(`pintor ${RUN}`, labour);
    await offering(labour).click();
    await typeNext(`plástica ${RUN}`, paint);
    await input.press('Escape');
    await typeNext(`pintor ${RUN}`, labour);
    await capture(page, `APP-INVOICE-F47-typed-after-choice-${size.width}x${size.height}`);
    await input.press('Enter');

    // Row 1 is the sheet's blank item; the three chosen follow it.
    for (const [uid, item] of [[2, paint], [3, labour], [4, labour]] as const) {
      await expect(sheet.locator(`[data-testid=sheet-row-${uid}-description]`)).toHaveValue(item.description);
    }
  });
}
