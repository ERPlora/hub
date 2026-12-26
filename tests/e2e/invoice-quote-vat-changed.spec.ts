// The invoice of a quote whose VAT changed, in Chrome and in the three sizes (apps/invoice/WORKBOOK.md, INVOICE-F35,
// INVOICE-F47): the rule of a tax category of the run's own is 21 % until yesterday and 22 % from today, and a quote
// dated yesterday, accepted, carries an item of that category at 21 % beside an item typed by hand at 21 %. «Convert
// into invoice» opens the sheet
// with 22 % on that item and 21 % on the typed one, says the VAT changed since the quote, and its total is the one
// «Issue invoice» issues. The invoice's VeriFactu record is sealed for the AEAT's test environment, never production.
// A draft of today whose category changes after it is saved opens on its own sheet the same way (INVOICE-F29): it shows, and
// says, the total that «Save» keeps.
// What the run makes is deleted after: the quotes, the invoices, the card, the rules and the category.
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { cleanInvoices, deleteQuotes, invoiceOf, issueSheet, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { post } from './signed-in';
import { A } from './stack';

const RUN = Date.now().toString(36);
const CUSTOMER = `e2e IVA cambiado ${RUN}`;
const CATEGORY = `e2e.vat_${RUN}`;
/** Two pots of paint of the run's category, 59.60 € before VAT, and an hour typed by hand at 21 %, 40 € before VAT. */
const ROWS = [
  { description: 'Paint', quantity: '2', unit_price: 2980, tax_category_key: CATEGORY },
  { description: 'Hour of work', quantity: '1', unit_price: 4000, tax_rate: '21' },
];
/** 59.60 + 13.11 (22 %) + 40 + 8.40 (21 %), in cents; at 21 % on both it was 120.52. */
const TODAY_S_TOTAL = 12111;
let card = '';
let today = '';
let yesterday = '';

/** The business's today and yesterday, on its own clock: the deployment's, Madrid's, while it chose none. */
function days(): { today: string; yesterday: string } {
  const zone = "coalesce(nullif(timezone, ''), 'Europe/Madrid')";
  const [today, yesterday] = psql(
    `select (now() at time zone ${zone})::date || ' ' || ((now() at time zone ${zone})::date - 1) from base_hub where slug = 'a'`,
  ).split(' ');
  return { today, yesterday };
}

/** A category of the run's own at 21 %; gives its rule. */
async function categoryAt21(context: BrowserContext, key: string): Promise<string> {
  await post(context, '/tax/categories', { key, name: `e2e VAT ${key}` }, 201);
  const rule = { country_code: 'ES', tax_category_key: key, rate_pct: '21', valid_from: '2026-01-01' };
  return (await post<{ id: string }>(context, '/tax/rules', rule, 201)).id;
}

/** The category's rule `id` ends yesterday and 22 % applies from today. */
async function raiseRate(context: BrowserContext, key: string, id: string): Promise<void> {
  await post(context, '/tax/rules/end', { id, valid_to: yesterday });
  await post(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, rate_pct: '22', valid_from: today }, 201);
}

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  ({ today, yesterday } = days());
  await raiseRate(context, CATEGORY, await categoryAt21(context, CATEGORY));
  card = (await createCard(context, { name: CUSTOMER, tax_id: 'B12345674', address: 'Calle Luna 3', postal_code: '28013', city: 'Madrid' })).id;
  await context.close();
});

/** A quote dated yesterday, priced by yesterday's rule, and accepted. */
async function acceptedYesterday(context: BrowserContext): Promise<string> {
  const quote = { customer_id: card, customer_name: CUSTOMER, date: yesterday, lines: ROWS };
  const made = await post<{ id: string; total_amount: number }>(context, '/invoice/quotes', quote, 201);
  expect(made.total_amount).toBe(12052);
  await post(context, '/invoice/quotes/accept', { quote_id: made.id });
  return made.id;
}

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name = '${CUSTOMER}'`);
  cleanInvoices();
  cleanCards();
  psql(`delete from tax_taxrule where category_id in (select id from tax_taxcategory where key like '${CATEGORY}%'); delete from tax_taxcategory where key like '${CATEGORY}%'`);
});

for (const size of FLEET_SIZES) {
  test(`INVOICE-F35 INVOICE-F47: the sheet of a quote whose VAT changed adds up with today's rate, the invoice's, at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    const id = await acceptedYesterday(page.context());
    await page.goto(`${A}/invoice/quotes/${id}/invoice`);
    const sheet = shown(page);
    await expect(sheet.locator('[data-testid=invoice-recipient-tax-id] input')).toHaveValue('B12345674');

    await expect(sheet.locator('[data-testid=invoice-sheet-tax-changed]')).toHaveText(
      'The VAT changed since the quote: the total is today’s, the one the invoice will have, not the one the customer accepted.',
    );
    await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('22');
    await expect(sheet.locator('[data-testid=sheet-row-2-rate]')).toHaveValue('21');
    await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText('121.11');

    const invoice = await invoiceOf(page.context(), await issueSheet(page));
    expect(invoice.total_amount).toBe(TODAY_S_TOTAL);
    const record = psql(`select environment || ' ' || qr_url from verifactu_record where invoice_id = '${invoice.id}' and record_type = 'alta'`);
    expect(record).toMatch(/^testing https:\/\/prewww2\.aeat\.es\//);
    expect(record).not.toContain('agenciatributaria.gob.es');
  });
}

for (const size of FLEET_SIZES) {
  test(`INVOICE-F29: a draft whose VAT changed opens with the total «Save» keeps, and says so, at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    const context = page.context();
    const key = `${CATEGORY}_${size.width}`;
    const rule = await categoryAt21(context, key);
    const lines = [{ ...ROWS[0], tax_category_key: key }, ROWS[1]];
    const made = await post<{ id: string; total_amount: number }>(context, '/invoice/quotes', { customer_name: CUSTOMER, date: today, lines }, 201);
    expect(made.total_amount).toBe(12052);
    await raiseRate(context, key, rule);

    await page.goto(`${A}/invoice/quotes/${made.id}`);
    const sheet = shown(page);
    const notice = sheet.locator('[data-testid=quote-sheet-tax-changed]');
    await expect(notice).toHaveText('The VAT changed since the quote was saved: the total you see is the one it will have when you save it.');
    await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('22');
    await expect(sheet.locator('[data-testid=sheet-row-2-rate]')).toHaveValue('21');
    await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText('121.11');
    await capture(page, `invoice-quote-vat-changed-${size.width}`);

    await sheet.locator('[data-testid=sheet-row-2-description]').fill('Hour of work, painting');
    const saved = page.waitForResponse((answer) => answer.url().endsWith('/invoice/quotes/update'));
    await sheet.locator('[data-testid=quote-sheet-save]').click();
    expect(((await (await saved).json()) as { total_amount: number }).total_amount).toBe(TODAY_S_TOTAL);
    await expect(notice).toHaveCount(0);
    await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText('121.11');
  });
}
