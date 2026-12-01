// A series of the business whose last row is of last year, in Chrome (apps/invoice/WORKBOOK.md): INVOICE-F03, the «Series»
// of a manual invoice still offers it once another series has opened this year; INVOICE-F11, its first invoice opens
// its year and numbers in it. The series go in codes of the run's own; what it creates is deleted.
import { expect, test } from '@playwright/test';

import { madridToday } from './assistant-setup';
import { A, api, login, shown } from './helpers';
import { cleanInvoices, flowShots, invoiceOf, issuedIds, openDialog, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const code = (tag: string): string => `E2E${tag}-${RUN}`.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
const LAST = code('L');
const OPEN = code('N');
const YEAR = Number(madridToday(new Date()).slice(0, 4));
const CUSTOMER = `e2e New year ${RUN}`;

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  for (const [series, year, name] of [[LAST, YEAR - 1, 'e2e last year'], [OPEN, YEAR, 'e2e this year']] as const) {
    const res = await api(context, A, 'POST', '/invoice/series', { code: series, invoice_type: 'F2', year, name });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
  }
  await context.close();
});

test.afterAll(() => cleanInvoices());

test('INVOICE-F03 and F11: a series of last year is still offered once this year has opened another, and numbers this year', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  await shown(page).locator('[data-testid=invoice-list-add]').click();
  const dialog = openDialog(page, 'invoice-create');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid=invoice-create-series]').click();
  const popover = page.locator('ion-popover.select-popover');
  const option = (label: string) => popover.locator('ion-radio').filter({ hasText: label });
  await expect(option(`${OPEN} — e2e this year (F2)`)).toHaveCount(1);
  await expect(option(`${LAST} — e2e last year (F2)`)).toHaveCount(1);
  await flowShots(page, 'INVOICE-F03-series-of-last-year', async (p) => {
    await expect(p.locator('ion-popover.select-popover ion-radio').filter({ hasText: LAST })).toBeVisible();
  });
  await option(`${LAST} — e2e last year (F2)`).click();
  await expect(popover).toHaveCount(0);
  await dialog.locator('[data-testid=invoice-recipient-name] input').fill(CUSTOMER);
  await dialog.locator('[data-testid=invoice-line-1-description] input').fill(`e2e Consulting ${RUN}`);
  await dialog.locator('[data-testid=invoice-line-1-price] input').fill('50');
  await dialog.locator('[data-testid=invoice-create-submit]').click();
  await expect(dialog).toBeHidden();

  await shown(page).locator('[data-testid=invoice-list-row]', { hasText: CUSTOMER }).click();
  await page.waitForURL(/\/invoice\/invoices\/[0-9a-f-]+$/);
  const id = page.url().split('/').at(-1)!;
  issuedIds.add(id);
  const invoice = await invoiceOf(page.context(), id);
  expect(invoice.number).toBe(`${LAST}-${YEAR}-000001`);
});
