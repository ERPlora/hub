// INVOICE-F03 and F11 in Chrome (apps/invoice/WORKBOOK.md): a series first created this year also numbers a manual
// invoice dated last year, in a series of that year born with its name, type and format, as FACT does. In each size the
// sheet issues one dated 31 December of last year in the run's series, and its page opens with its number. What it
// creates is deleted.
import { expect, test } from '@playwright/test';

import { madridToday } from './assistant-setup';
import { pickDay } from './date-time-fields';
import { api } from './hub-api';
import { cleanInvoices, flowShots, invoiceOf, issueSheet, readyToInvoice, runSeriesCode } from './invoice-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { stamp } from './sale-helpers';
import { choose } from './task-helpers';

const RUN = stamp();
const SERIES = runSeriesCode(RUN);
const THIS_YEAR = Number(madridToday(new Date()).slice(0, 4));
const LAST_DAY_OF_LAST_YEAR = `${THIS_YEAR - 1}-12-31`;

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const created = await api(context, A, 'POST', '/invoice/series', { code: SERIES, invoice_type: 'F1', year: THIS_YEAR, name: 'e2e projects' });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  await context.close();
});

test.afterAll(() => cleanInvoices());

for (const size of FLEET_SIZES) {
  test(`INVOICE-F03 and F11 at ${size.width}: a series created this year numbers an invoice of last year`, async ({ page, context }) => {
    await page.setViewportSize(size);
    await login(page, A, '/invoice/invoices');
    await shown(page).locator('[data-testid=invoice-list-add]').click();
    await page.waitForURL(/\/invoice\/invoices\/new$/);
    const sheet = shown(page);
    await choose(page, sheet.locator('[data-testid=invoice-create-series]'), `${SERIES} — e2e projects \\(F1\\)`);
    await pickDay(page, sheet.locator('[data-testid=invoice-sheet-issue-date]'), LAST_DAY_OF_LAST_YEAR);
    await sheet.locator('[data-testid=invoice-recipient-name] input').fill(`e2e Proyecto ${RUN}`);
    await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('12345678Z');
    await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Sol 5, 28013 Madrid');
    await sheet.locator('[data-testid=sheet-row-1-description]').fill(`e2e Project ${RUN}`);
    await sheet.locator('[data-testid=sheet-row-1-price]').fill('50');

    const invoice = await invoiceOf(context, await issueSheet(page));
    expect([invoice.invoice_type, invoice.status]).toEqual(['F1', 'issued']);
    expect(invoice.number).toMatch(new RegExp(`^${SERIES}-${THIS_YEAR - 1}-\\d{6}$`));
    await expect(shown(page).locator('[data-testid=invoice-document-status]')).toHaveText('Issued');
    if (size.width === 1440) {
      await flowShots(page, 'INVOICE-F03-earlier-year', async (p) => {
        await expect(shown(p).locator('[data-testid=invoice-document-status]')).toBeVisible();
      });
    }
  });
}
