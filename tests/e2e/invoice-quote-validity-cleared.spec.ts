// Quotes in Chrome (apps/invoice/WORKBOOK.md, INVOICE-F29 and F36): on the sheet of a saved quote, «Valid until»
// cleared says «30 days after its date», and saved with a date after the validity it had, the quote is valid 30 days
// after its new date, instead of being refused for a validity the sheet no longer shows (hub#4335). What the run makes
// is deleted.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { clearPick, dayAsShown, localDay, pickDay } from './date-time-fields';
import { api } from './hub-api';
import { cleanInvoices, deleteQuotes, readyToInvoice } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { A } from './stack';

const CUSTOMER = `e2e Validez ${stamp()}`;
const WORK = { description: 'Hours of work', quantity: '2', unit_price: 4000, tax_rate: '21' };

interface Quote {
  id: string;
  number: string;
  date: string;
  valid_until: string;
}

test.beforeAll(async ({ browser }) => {
  await (await readyToInvoice(browser)).close();
});

test.afterAll(() => {
  deleteQuotes(`select id from invoice_quote where customer_name like '${CUSTOMER}%'`);
  cleanInvoices();
});

test('INVOICE-F29: a quote saved with «Valid until» cleared is valid 30 days after its new date (hub#4335)', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/quotes');
  const made = await api<Quote>(page.context(), A, 'POST', '/invoice/quotes', {
    customer_name: CUSTOMER,
    valid_until: localDay(40),
    lines: [WORK],
  });
  expect(made.status).toBe(201);
  await page.goto(`/invoice/quotes/${made.data.id}`);
  await saveSessionForTheSweep(page.context());
  const sheet = shown(page);
  const validity = sheet.locator('[data-testid=sheet-valid-until]');
  await expect(validity.locator('input')).toHaveValue(dayAsShown(localDay(40)));

  await clearPick(page, validity, 'date');
  await expect(validity.locator('input')).toHaveValue('');
  await expect(validity.locator('input')).toHaveAttribute('placeholder', '30 days after its date');
  await pickDay(page, sheet.locator('[data-testid=sheet-date]'), localDay(48));
  await capture(page, 'invoice-quote-validity-cleared-1440', { fullPage: true });
  await sheet.locator('[data-testid=quote-sheet-save]').click();

  await expect(validity.locator('input')).toHaveValue(dayAsShown(localDay(78)));
  await expect(sheet.getByText(/The validity cannot be before/)).toHaveCount(0);
  const saved = await api<Quote>(page.context(), A, 'GET', `/invoice/quotes/detail?quote_id=${made.data.id}`);
  expect([saved.data.date, saved.data.valid_until]).toEqual([localDay(48), localDay(78)]);
});
