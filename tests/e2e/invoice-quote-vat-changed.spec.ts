// The invoice of a quote whose VAT changed, in Chrome and in the three sizes (apps/invoice/WORKBOOK.md, INVOICE-F35,
// INVOICE-F47): the rule of a tax category of the run's own is 21 % until yesterday and 22 % from today, and a quote
// dated yesterday, accepted, carries an item of that category at 21 % beside an item typed by hand at 21 %. «Convert
// into invoice» opens the sheet
// with 22 % on that item and 21 % on the typed one, says the VAT changed since the quote, and its total is the one
// «Issue invoice» issues. The invoice's VeriFactu record is sealed for the AEAT's test environment, never production.
// A draft of today whose category changes after it is saved opens on its own sheet the same way (INVOICE-F29): it shows, and
// says, the total that «Save» keeps, also after its date moves to a day with another rate, and with an equivalence
// surcharge on its category. A quote accepted or rejected before the change shows what it kept, and its PDF is downloaded
// and its email opened without saving it.
// What the run makes is deleted after: the quotes, the invoices, the card, the rules and the category.
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanUp as cleanCards, createCard } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { cleanInvoices, deleteQuotes, invoiceOf, issueSheet, readyToInvoice } from './invoice-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { post } from './signed-in';
import { A } from './stack';
import { pressBarAction } from './topbar';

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

for (const size of FLEET_SIZES) {
  test(`INVOICE-F29 INVOICE-F47: a draft moved to a day with another VAT shows the total «Save» keeps, at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    const made = await post<{ id: string; total_amount: number }>(page.context(), '/invoice/quotes', { customer_name: CUSTOMER, date: today, lines: ROWS }, 201);
    expect(made.total_amount).toBe(TODAY_S_TOTAL);
    await page.goto(`${A}/invoice/quotes/${made.id}`);
    const sheet = shown(page);
    const total = sheet.locator('[data-testid=sheet-totals-total]');
    await expect(total).toContainText('121.11');

    await pickDay(page, sheet.locator('[data-testid=sheet-date]'), yesterday);
    await expect(sheet.locator('[data-testid=sheet-row-1-rate]')).toHaveValue('21');
    await expect(total).toContainText('120.52');
    await capture(page, `invoice-quote-vat-other-day-${size.width}`);
    const saved = page.waitForResponse((answer) => answer.url().endsWith('/invoice/quotes/update'));
    await sheet.locator('[data-testid=quote-sheet-save]').click();
    expect(((await (await saved).json()) as { total_amount: number }).total_amount).toBe(12052);
    await expect(total).toContainText('120.52');
  });
}

for (const size of FLEET_SIZES) {
  test(`INVOICE-F47: a draft with an equivalence surcharge shows it in the total «Save» keeps, at ${size.width}x${size.height}`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/invoice/quotes');
    const context = page.context();
    const key = `${CATEGORY}_surcharge_${size.width}`;
    const component = { parent_id: await categoryAt21(context, key), component_label: 'Recargo de equivalencia', tax_type: 'surcharge', rate_pct: '5.2' };
    await post(context, '/tax/rules', { country_code: 'ES', tax_category_key: key, valid_from: '2026-01-01', ...component }, 201);
    const lines = [
      { description: 'Paint', quantity: '2', unit_price: 1000, tax_category_key: key },
      { description: 'Hour of work', quantity: '20', unit_price: 4000, tax_rate: '21' },
    ];
    const made = await post<{ id: string; total_amount: number }>(context, '/invoice/quotes', { customer_name: CUSTOMER, date: today, lines }, 201);
    expect(made.total_amount).toBe(99324);

    await page.goto(`${A}/invoice/quotes/${made.id}`);
    const sheet = shown(page);
    await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText('993.24');
    await expect(sheet.locator('[data-testid=sheet-totals-rate]').filter({ hasText: 'Equivalence surcharge 5.2%' })).toContainText('1.04');
    await capture(page, `invoice-quote-surcharge-${size.width}`);
    await sheet.locator('[data-testid=sheet-row-2-description]').fill('Hour of work, painting');
    const saved = page.waitForResponse((answer) => answer.url().endsWith('/invoice/quotes/update'));
    await sheet.locator('[data-testid=quote-sheet-save]').click();
    expect(((await (await saved).json()) as { total_amount: number }).total_amount).toBe(99324);
    await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText('993.24');
  });
}

for (const answer of ['accept', 'reject'] as const) {
  test(`INVOICE-F29 INVOICE-F33 INVOICE-F34: a quote answered («${answer}») before its VAT changed keeps what was saved, and is downloaded and emailed without saving it`, async ({ page }) => {
    await login(page, A, '/invoice/quotes');
    const context = page.context();
    const key = `${CATEGORY}_${answer}`;
    const rule = await categoryAt21(context, key);
    const lines = [{ ...ROWS[0], tax_category_key: key }, ROWS[1]];
    const made = await post<{ id: string; number: string }>(context, '/invoice/quotes', { customer_name: CUSTOMER, date: today, lines }, 201);
    await post(context, `/invoice/quotes/${answer}`, { quote_id: made.id });
    await raiseRate(context, key, rule);
    const updates: string[] = [];
    page.on('request', (request) => void (request.url().endsWith('/invoice/quotes/update') && updates.push(request.url())));

    await page.goto(`${A}/invoice/quotes/${made.id}`);
    const sheet = shown(page);
    await expect(sheet.frameLocator('iframe').locator('.summary .grand')).toContainText('120.52');
    await expect(sheet.locator('[data-testid=quote-sheet-tax-changed]')).toHaveCount(0);
    const download = page.waitForEvent('download');
    await pressBarAction(page, 'quote-sheet-pdf');
    expect((await download).suggestedFilename()).toBe(`${made.number}.pdf`);
    await pressBarAction(page, 'quote-sheet-email');
    await expect(page.locator('ion-modal[data-testid=invoice-email]:not(.overlay-hidden)')).toBeVisible();
    await expect(sheet.locator('[data-testid=quote-sheet-failure]')).toHaveCount(0);
    await capture(page, `invoice-quote-${answer}-vat-changed`);
    expect(updates).toEqual([]);
  });
}
