// Invoicing's numbering series in Chrome (apps/invoice/WORKBOOK.md):
//   - INVOICE-F12: the owner creates a series that continues another system's numbering (next number 7), its
//     number format chosen from the list by the number it gives («E2EW/<year>/0001»);
//   - INVOICE-F13: edits its name; once it has numbered an invoice, prefix, format and next number are
//     locked (the page says why, the server refuses them with 409).
//   - hub#3423: emptying the prefix of a series leaves it with its code, and two series so emptied number apart.
//   - hub#3432: a series with the numbers another series already gives is refused under «Prefix», saying which series
//     numbers like that, in English and in Spanish.
//   - hub#888: year and next number refused with the same words lose their marks one by one, as corrected.
//   - hub#2709: in Spanish, a series created by itself («Invoices» in its row) edits as «Facturas», the name the
//     list shows, and saving it untouched leaves its row as it was.
// What this file creates is deleted after it, and the hub's numbering is left as found.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanInvoices, openDialog, ensureIssuer, flowShots, issueByHand, snapshotSeries } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { pickSelect } from './tax-helpers';

const RUN = stamp();
const CODE = `E2E${RUN}`.slice(0, 20);
const PREFIX = 'E2EW';
let year: number;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/invoice/series');
  snapshotSeries();
  await ensureIssuer(context);
  year = (await api<{ fiscal_year: number }>(context, A, 'GET', '/invoice/numbering/status')).data.fiscal_year;
  await context.close();
});

test.afterAll(() => {
  cleanInvoices();
});

interface SeriesOut {
  id: string;
  code: string;
  name: string;
  format: string;
  current_number: number;
  next_number: string;
  format_locked: boolean;
}

async function seriesOf(page: Page): Promise<SeriesOut> {
  const res = await api<{ rows: SeriesOut[] }>(page.context(), A, 'GET', `/invoice/series?code=${CODE}&limit=10`);
  expect(res.data.rows, `series ${CODE}`).toHaveLength(1);
  return res.data.rows[0];
}

const rowOf = (page: Page) => shown(page).locator('[data-testid=invoice-series-row]', { hasText: CODE }).first();

/** An invoice by hand in the series `code`, for `customer`. */
const issueIn = (context: BrowserContext, code: string, customer: string) =>
  issueByHand(context, {
    series_code: code,
    customer_name: `e2e ${customer} ${RUN}`,
    customer_tax_id: '12345678Z',
    customer_address: 'Calle Sol 5, Madrid',
    lines: [{ description: `e2e Course ${RUN}`, quantity: '1', unit_price: 1000, tax_rate: '21' }],
  });

test('INVOICE-F12 and F13: a series that continues at 7, renamed, and locked once it numbers', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/series');

  // «New series»: code, name, type F1 (by default), the business's year, prefix, a format of the list and next number.
  await shown(page).locator('[data-testid=invoice-series-add]').click();
  const form = openDialog(page, 'invoice-series-form');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=invoice-series-year] input')).toHaveValue(String(year));
  await form.locator('[data-testid=invoice-series-name] input').fill(`e2e Online ${RUN}`);
  await form.locator('[data-testid=invoice-series-prefix] input').fill(PREFIX);
  // Closed, the list says the number of the chosen format with the prefix just written.
  await expect(form.locator('[data-testid=invoice-series-format] .select-text')).toHaveText(`${PREFIX}-${year}-000001 (default)`);
  await pickSelect(page, form.locator('[data-testid=invoice-series-format]'), `${PREFIX}/${year}/0001`);
  await expect(form.locator('[data-testid=invoice-series-format-other]')).toHaveCount(0);
  await form.locator('[data-testid=invoice-series-next-number] input').fill('7');

  // hub#461: a code of another shape is marked under its field; correcting it takes the mark and the notice away.
  // hub#872: what it says there is what a code takes, never the generic «Enter a valid value.».
  const code = form.locator('[data-testid=invoice-series-code]');
  const notice = form.locator('[data-testid=invoice-series-form-error]');
  const takes = 'Use only letters without accents, digits, hyphens (-) and underscores (_), starting with a letter or a digit.';
  await code.locator('input').fill('E2E-?');
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(code).toHaveClass(/ion-invalid/);
  await expect(code).toContainText(takes);
  await expect(code).not.toContainText('Enter a valid value.');
  await expect(notice).toBeVisible();
  await flowShots(page, 'INVOICE-F12-refused', async (p) => {
    await expect(openDialog(p, 'invoice-series-form').locator('[data-testid=invoice-series-code]')).toContainText(takes);
  });
  await code.locator('input').fill(CODE);
  await expect(code).not.toHaveClass(/ion-invalid/);
  await expect(code).not.toContainText(takes);
  await expect(notice).toBeHidden();

  // hub#888: year and next number left empty are refused with the same words; correcting the year takes the mark
  // from the year alone, and the next number keeps its own until it is corrected too.
  const yearField = form.locator('[data-testid=invoice-series-year]');
  const nextField = form.locator('[data-testid=invoice-series-next-number]');
  const whole = 'Enter a whole number.';
  await yearField.locator('input').fill('');
  await nextField.locator('input').fill('');
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(yearField).toHaveClass(/ion-invalid/);
  await expect(nextField).toHaveClass(/ion-invalid/);
  await expect(yearField).toContainText(whole);
  await expect(nextField).toContainText(whole);
  await flowShots(page, 'INVOICE-F12-refused-same-words', async (p) => {
    await expect(openDialog(p, 'invoice-series-form').locator('[data-testid=invoice-series-next-number]')).toContainText(whole);
  });
  await yearField.locator('input').fill(String(year));
  await expect(yearField).not.toHaveClass(/ion-invalid/);
  await expect(yearField).not.toContainText(whole);
  await expect(nextField).toHaveClass(/ion-invalid/);
  await expect(nextField).toContainText(whole);
  await flowShots(page, 'INVOICE-F12-year-corrected', async (p) => {
    const dialog = openDialog(p, 'invoice-series-form');
    await expect(dialog.locator('[data-testid=invoice-series-year]')).not.toHaveClass(/ion-invalid/);
    await expect(dialog.locator('[data-testid=invoice-series-next-number]')).toContainText(whole);
  });
  await nextField.locator('input').fill('7');
  await expect(nextField).not.toHaveClass(/ion-invalid/);
  await expect(notice).toBeHidden();
  await flowShots(page, 'INVOICE-F12', async (p) => {
    await expect(openDialog(p, 'invoice-series-form')).toBeVisible();
  });
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(form).toBeHidden();

  const created = await seriesOf(page);
  expect([created.format, created.current_number, created.next_number, created.format_locked]).toEqual([
    '{prefix}/{year}/{seq:04d}',
    6,
    `${PREFIX}/${year}/0007`,
    false,
  ]);
  await shown(page).locator('[data-testid=invoice-series-search] input').fill(CODE);
  await expect(rowOf(page)).toContainText(`e2e Online ${RUN}`);
  // «Format» says the number the list gave when it was chosen, never the placeholders it is stored with.
  await expect(rowOf(page)).toContainText(`${PREFIX}/${year}/0001`);
  await expect(rowOf(page)).not.toContainText('{');
  await flowShots(page, 'INVOICE-F12-list', async (p) => {
    await expect(rowOf(p)).toBeVisible();
  });

  // Edit: code, type and year locked; the next number it will hand out; a new name.
  await rowOf(page).click();
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=invoice-series-code] input')).toBeDisabled();
  await expect(form.locator('[data-testid=invoice-series-preview]')).toContainText(`${PREFIX}/${year}/0007`);
  await form.locator('[data-testid=invoice-series-name] input').fill(`e2e Web shop ${RUN}`);
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(form).toBeHidden();
  await expect(rowOf(page)).toContainText(`e2e Web shop ${RUN}`);
  expect((await seriesOf(page)).name).toBe(`e2e Web shop ${RUN}`);

  // An invoice in it takes number 7; from then on prefix, format and next number are frozen.
  const issued = await issueIn(context, CODE, 'Serie');
  expect(issued.number).toBe(`${PREFIX}/${year}/0007`);

  // The table catches up by itself: «Current no.» 7.
  await expect(rowOf(page)).toContainText(/(?:0001|Current no\.)\s*7\s*(?:Active\s*)?Yes/);
  await rowOf(page).click();
  await expect(form.locator('[data-testid=invoice-series-format-locked]')).toBeVisible();
  for (const field of ['prefix', 'next-number']) {
    await expect(form.locator(`[data-testid=invoice-series-${field}] input`)).toBeDisabled();
  }
  await expect(form.locator('[data-testid=invoice-series-format]')).toHaveClass(/select-disabled/);
  await expect(form.locator('[data-testid=invoice-series-preview]')).toContainText(`${PREFIX}/${year}/0008`);
  await flowShots(page, 'INVOICE-F13', async (p) => {
    await expect(openDialog(p, 'invoice-series-form').locator('[data-testid=invoice-series-format-locked]')).toBeVisible();
  });
  await form.locator('[data-testid=invoice-series-form-cancel]').click();
  await expect(form).toBeHidden();

  const series = await seriesOf(page);
  const refused = await api<{ error: { code: string } }>(context, A, 'POST', '/invoice/series/update', { series_id: series.id, prefix: 'OTHER' });
  expect([refused.status, refused.data.error.code]).toEqual([409, 'invoice.series_locked']);
});

test('INVOICE-F13: an emptied prefix is the code again, and two series never give the same number (hub#3423)', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/series');
  const codes = ['P', 'Q'].map((letter) => `E2E${letter}${RUN}`.slice(0, 20));
  const form = openDialog(page, 'invoice-series-form');
  for (const code of codes) {
    const prefix = `X${code.slice(3, 4)}`;
    const made = await api(context, A, 'POST', '/invoice/series', { code, invoice_type: 'F1', year, prefix });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    await shown(page).locator('[data-testid=invoice-series-search] input').fill(code);
    const row = shown(page).locator('[data-testid=invoice-series-row]', { hasText: code }).first();
    await expect(row).toContainText(`${prefix}-${year}-000001`);
    await row.click();
    await expect(form).toBeVisible();
    await form.locator('[data-testid=invoice-series-prefix] input').fill('');
    // The window says the number the series will give without a prefix of its own, and that is the one it gives.
    await expect(form.locator('[data-testid=invoice-series-format] .select-text')).toHaveText(`${code}-${year}-000001 (default)`);
    await form.locator('[data-testid=invoice-series-form-submit]').click();
    await expect(form).toBeHidden();
    await expect(row).toContainText(`${code}-${year}-000001`);
  }
  await flowShots(page, 'INVOICE-F13-emptied-prefix', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-series-row]', { hasText: codes[1] }).first()).toBeVisible();
  });
  const numbers = [];
  for (const code of codes) numbers.push((await issueIn(context, code, 'Prefijo')).number);
  expect(numbers).toEqual(codes.map((code) => `${code}-${year}-000001`));
});

const SAME_NUMBERS = {
  en: (code: string, number: string) =>
    `The ${code} series already numbers like this (${number}): choose another prefix or another format.`,
  es: (code: string, number: string) => `La serie ${code} ya numera así (${number}): elige otro prefijo u otro formato.`,
};

/** In the Series window, a series with the prefix of `taken` is refused under «Prefix», saying which series numbers
 *  like that; another prefix takes the mark away and creates it. */
async function refusedWithTheNumbersOfAnother(page: Page, context: BrowserContext, language: 'en' | 'es'): Promise<void> {
  const tag = `${language.toUpperCase()}${RUN}`;
  const [taken, other] = ['S', 'T'].map((letter) => `E2E${letter}${tag}`.slice(0, 20));
  const made = await api(context, A, 'POST', '/invoice/series', { code: taken, invoice_type: 'F1', year, prefix: `S${tag}` });
  expect(made.status, JSON.stringify(made.data)).toBe(201);

  await shown(page).locator('[data-testid=invoice-series-add]').click();
  const form = openDialog(page, 'invoice-series-form');
  await expect(form).toBeVisible();
  await form.locator('[data-testid=invoice-series-code] input').fill(other);
  await form.locator('[data-testid=invoice-series-name] input').fill(`e2e Workshop ${RUN}`);
  const prefix = form.locator('[data-testid=invoice-series-prefix]');
  await prefix.locator('input').fill(`S${tag}`);
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  const said = SAME_NUMBERS[language](taken, `S${tag}-${year}-000001`);
  await expect(prefix).toHaveClass(/ion-invalid/);
  await expect(prefix).toContainText(said);
  await flowShots(page, `INVOICE-F12-same-numbers-${language}`, async (p) => {
    await expect(openDialog(p, 'invoice-series-form').locator('[data-testid=invoice-series-prefix]')).toContainText(said);
  });

  await prefix.locator('input').fill(`W${tag}`);
  await expect(prefix).not.toHaveClass(/ion-invalid/);
  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(form).toBeHidden();
  const created = await api<{ rows: SeriesOut[] }>(context, A, 'GET', `/invoice/series?code=${other}&limit=10`);
  expect(created.data.rows.map((row) => row.next_number)).toEqual([`W${tag}-${year}-000001`]);
}

test('INVOICE-F12: a series is not created with the numbers another series gives (hub#3432)', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/series');
  await refusedWithTheNumbersOfAnother(page, context, 'en');
});

test('INVOICE-F12 in Spanish: a series is not created with the numbers another series gives', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/invoice/series');
  await refusedWithTheNumbersOfAnother(page, context, 'es');
  await context.close();
});

test('INVOICE-F13 in Spanish: a series created by itself edits with the name the list shows', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/invoice/series');
  const listed = await api<{ rows: SeriesOut[] }>(context, A, 'GET', `/invoice/series?code=FACT&year=${year}&limit=10`);
  if (listed.data.rows.length === 0) {
    // FACT is born with the first invoice of the year, as in a business that has not set up its series.
    await issueIn(context, 'FACT', 'Factory');
  }
  const factory = async () =>
    (await api<{ rows: SeriesOut[] }>(context, A, 'GET', `/invoice/series?code=FACT&year=${year}&limit=10`)).data.rows[0];
  expect((await factory()).name, 'FACT keeps its English name in its row').toBe('Invoices');

  await shown(page).locator('[data-testid=invoice-series-search] input').fill('FACT');
  const row = shown(page).locator('[data-testid=invoice-series-row]', { hasText: 'Facturas' }).first();
  await expect(row).toContainText(String(year));
  await row.click();
  const form = openDialog(page, 'invoice-series-form');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=invoice-series-name] input')).toHaveValue('Facturas');
  await flowShots(page, 'INVOICE-F13-factory-name', async (p) => {
    await expect(openDialog(p, 'invoice-series-form').locator('[data-testid=invoice-series-name] input')).toHaveValue('Facturas');
  });

  await form.locator('[data-testid=invoice-series-form-submit]').click();
  await expect(form).toBeHidden();
  expect((await factory()).name).toBe('Invoices');
  await expect(row).toContainText('Facturas');
  await context.close();
});
