// INVOICE-F13 and INVOICE-F32 (apps/invoice/WORKBOOK.md): «Next number» in «Edit series <code>» and in «Quote
// numbering» follows what is typed before saving, as the server writes it without using it, at the three sizes; saved
// so, the series and the quotes number next with that very number. What this file creates is deleted after it, and the
// quotes' numbering is left as found.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanInvoices, openDialog, snapshotSeries } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { pickSelect } from './tax-helpers';

const RUN = stamp();

interface Numbering {
  prefix: string;
  format: string;
  next_number: string;
}

let year: number;
let quotesBefore: Numbering | undefined;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/series');
  snapshotSeries();
  year = (await api<{ fiscal_year: number }>(context, A, 'GET', '/invoice/numbering/status')).data.fiscal_year;
  quotesBefore = (await api<Numbering>(context, A, 'GET', '/invoice/quote_numbering')).data;
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanInvoices();
  if (!quotesBefore) return;
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/invoice/quotes');
  const restored = await api(context, A, 'POST', '/invoice/quote_numbering', { prefix: quotesBefore.prefix, format: quotesBefore.format });
  expect(restored.status).toBe(200);
  await context.close();
});

async function editSeries(page: Page, code: string) {
  await shown(page).locator('[data-testid=invoice-series-search] input').fill(code);
  await shown(page).locator('[data-testid=invoice-series-row]', { hasText: code }).first().click();
  const form = openDialog(page, 'invoice-series-form');
  await expect(form).toBeVisible();
  return form;
}

for (const [index, size] of THREE_SIZES.entries()) {
  test(`INVOICE-F13: «Next number» follows the next number and the format typed at ${size.width}x${size.height}`, async ({ page, context }) => {
    const code = `E2EN${index}${RUN}`.slice(0, 20);
    const prefix = `N${index}${RUN}`.slice(0, 14);
    await page.setViewportSize(size);
    await login(page, A, '/invoice/series');
    await saveSessionForTheSweep(context);
    const created = await api<{ id: string }>(context, A, 'POST', '/invoice/series', {
      code,
      name: `e2e Events ${RUN}`,
      invoice_type: 'F1',
      year,
      prefix,
      format: '{prefix}/{year}/{seq:04d}',
      next_number: 120,
    });
    expect(created.status).toBe(201);

    const form = await editSeries(page, code);
    const line = form.locator('[data-testid=invoice-series-preview]');
    await expect(line).toHaveText(`Next number: ${prefix}/${year}/0120`);
    await form.locator('[data-testid=invoice-series-next-number] input').fill('125');
    await expect(line).toHaveText(`Next number: ${prefix}/${year}/0125`);
    await pickSelect(page, form.locator('[data-testid=invoice-series-format]'), `${prefix}-${year}-0001`);
    await expect(line).toHaveText(`Next number: ${prefix}-${year}-0125`);
    await line.scrollIntoViewIfNeeded();
    await capture(page, `invoice-series-next-number-typed-${size.width}x${size.height}`);

    await form.locator('[data-testid=invoice-series-form-submit]').click();
    await expect(form).toBeHidden();
    const peek = await api<Numbering>(context, A, 'GET', `/invoice/series/peek_next?series_id=${created.data.id}`);
    expect(peek.data.next_number).toBe(`${prefix}-${year}-0125`);
  });

  test(`INVOICE-F32: «Next number» follows the prefix and the format typed at ${size.width}x${size.height}`, async ({ page, context }) => {
    const prefix = `OF${index}${RUN}`.slice(0, 12);
    await page.setViewportSize(size);
    await login(page, A, '/invoice/quotes');
    const kept = (await api<Numbering>(context, A, 'GET', '/invoice/quote_numbering')).data;
    const sequence = /(\d+)$/.exec(kept.next_number)?.[1];
    expect(sequence, kept.next_number).toBeTruthy();

    await shown(page).locator('[data-testid=quote-numbering-open]').click();
    const form = openDialog(page, 'quote-numbering');
    const line = form.locator('[data-testid=quote-numbering-next]');
    await expect(line).toHaveText(`Next number: ${kept.next_number}`);
    await form.locator('[data-testid=quote-numbering-prefix] input').fill(prefix);
    await pickSelect(page, form.locator('[data-testid=quote-numbering-format]'), `${prefix}/${year}/0001`);
    const expected = `${prefix}/${year}/${String(Number(sequence)).padStart(4, '0')}`;
    await expect(line).toHaveText(`Next number: ${expected}`);
    await capture(page, `quote-numbering-next-typed-${size.width}x${size.height}`);

    await form.locator('[data-testid=quote-numbering-submit]').click();
    await expect(form).toBeHidden();
    expect((await api<Numbering>(context, A, 'GET', '/invoice/quote_numbering')).data.next_number).toBe(expected);
  });
}
