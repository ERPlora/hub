// The two dates of a manual invoice in Chrome (apps/invoice/WORKBOOK.md): INVOICE-F03, an invoice of yesterday that fell
// due yesterday too, written on its sheet, and a day before the last invoice of its series refused under the field;
// INVOICE-F17 and F19, its due date on its page, «Overdue», and «Paid» once paid; INVOICE-F16, the list keeps the
// overdue ones. The invoices go in a series of the run's own, so the ones of today in FACT never stop it. What it
// creates is deleted.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { madridToday, shifted } from './assistant-setup';
import { dayAsShown, pickDay } from './date-time-fields';
import { a4, cleanInvoices, flowShots, issueSheet, readyToInvoice } from './invoice-helpers';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { stamp } from './sale-helpers';
import { choose } from './task-helpers';

const RUN = stamp();
const SERIES = `E2E-${RUN}`.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
const TODAY = madridToday(new Date());
const YESTERDAY = shifted(TODAY, -1);
const BEFORE = shifted(TODAY, -2);

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const series = await api(context, A, 'POST', '/invoice/series', { code: SERIES, invoice_type: 'F2', year: Number(YESTERDAY.slice(0, 4)), name: 'e2e dates' });
  expect(series.status, JSON.stringify(series.data)).toBe(201);
  await context.close();
});

test.afterAll(() => cleanInvoices());

/** The sheet of a new manual invoice in the run's series, with one item. */
async function newInvoice(page: Page, customer: string) {
  await shown(page).locator('[data-testid=invoice-list-add]').click();
  await page.waitForURL(/\/invoice\/invoices\/new$/);
  const sheet = shown(page);
  await choose(page, sheet.locator('[data-testid=invoice-create-series]'), `${SERIES} — e2e dates \\(F2\\)`);
  await sheet.locator('[data-testid=invoice-recipient-name] input').fill(customer);
  await sheet.locator('[data-testid=sheet-row-1-description]').fill(`e2e Consulting ${RUN}`);
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('50');
  return sheet;
}

/** A day as the A4 prints it in English (Django's short date, `m/d/Y`). */
const printedDay = (day: string): string => `${day.slice(5, 7)}/${day.slice(8, 10)}/${day.slice(0, 4)}`;
/** What the A4's head says beside `label` («Date», «Due date», «Operation date»). */
const fact = (page: Page, label: string) => a4(page).locator('table.doc-grid tr', { hasText: new RegExp(`^${label}\\d`) }).locator('.v');

test('INVOICE-F03, F16, F17 and F19: an invoice of yesterday that fell due is overdue until it is paid', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  const customer = `e2e Vencida ${RUN}`;
  const sheet = await newInvoice(page, customer);
  const issued = sheet.locator('[data-testid=invoice-sheet-issue-date]');
  const due = sheet.locator('[data-testid=invoice-sheet-due-date]');
  await expect(issued.locator('input')).toHaveValue(dayAsShown(TODAY));
  await expect(due.locator('input')).toHaveValue('');
  await pickDay(page, issued, YESTERDAY);
  await pickDay(page, due, YESTERDAY);
  await expect(issued.locator('input')).toHaveValue(dayAsShown(YESTERDAY));
  await flowShots(page, 'INVOICE-F03-dates', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-sheet-due-date]')).toBeVisible();
  });

  // Issued, its page opens: its A4 with its two days and no other day of the operation, and «Overdue».
  await issueSheet(page);
  const detail = shown(page);
  await expect(fact(page, 'Date')).toHaveText(printedDay(YESTERDAY));
  await expect(fact(page, 'Due date')).toHaveText(printedDay(YESTERDAY));
  await expect(fact(page, 'Operation date')).toHaveCount(0);
  await expect(detail.locator('[data-testid=invoice-document-status]')).toHaveText('Overdue');
  await flowShots(page, 'INVOICE-F17-overdue', async (p) => {
    await expect(fact(p, 'Due date')).toBeVisible();
  });
  const invoicePage = page.url();
  // Its row by its id: on a phone the customer waits under it.
  const listRow = (p: Page) => shown(p).locator(`[data-testid=invoice-list-row][data-id="${new URL(invoicePage).pathname.split('/').pop()}"]`);

  // The list says so by itself, and keeps it among the overdue ones.
  await page.goto(`${A}/invoice/invoices`);
  const row = listRow(page);
  await expect(row.locator('[data-testid=invoice-list-status]')).toHaveText('Overdue');
  await shown(page).locator('[data-testid=invoice-list-filters-toggle]').click();
  const panel = shown(page).locator('[data-testid=invoice-list-filters-panel]');
  await choose(page, panel.locator('[data-testid=invoice-list-filter-status]'), 'Overdue');
  await panel.locator('[data-testid=invoice-list-filters-apply]').click();
  await expect(panel).toBeHidden();
  await expect(row).toBeVisible();
  await expect(shown(page).locator('[data-testid=invoice-list-status]').filter({ hasNotText: 'Overdue' })).toHaveCount(0);
  await flowShots(page, 'INVOICE-F16-overdue', async (p) => {
    await expectInOpenedRow(p, listRow(p), (opened) => expect(opened.locator('[data-testid=invoice-list-status]').first()).toBeVisible(ONE_LOOK));
  });

  await page.goto(invoicePage);
  await detail.locator('[data-testid=invoice-document-mark-paid]').click();
  const confirm = page.locator('ion-modal').filter({ hasText: 'as paid?' }).last();
  await confirm.locator('.ep-form-modal__submit').click();
  await expect(confirm).toBeHidden();
  await expect(shown(page).locator('[data-testid=invoice-document-status]')).toHaveText('Paid');
  await expect(fact(page, 'Due date')).toHaveText(printedDay(YESTERDAY));
  await page.goto(`${A}/invoice/invoices`);
  await expect(listRow(page).locator('[data-testid=invoice-list-status]')).toHaveText('Paid');

  // One of the day before would go before the last of its series: said under the field, and nothing is issued.
  const second = await newInvoice(page, `e2e Antes ${RUN}`);
  const again = second.locator('[data-testid=invoice-sheet-issue-date]');
  await pickDay(page, again, BEFORE);
  await second.locator('[data-testid=invoice-sheet-issue]').click();
  await expect(again.locator('.error-text')).toContainText('An invoice cannot be dated before the last one of its series');
  await expect(page).toHaveURL(/\/invoice\/invoices\/new$/);
  await flowShots(page, 'INVOICE-F03-date-refused', async (p) => {
    await expect(shown(p).locator('[data-testid=invoice-sheet-issue-date] .error-text')).toBeVisible();
  });
  await pickDay(page, again, YESTERDAY);
  await expect(again.locator('.error-text')).toBeHidden();
  await issueSheet(page);
  await expect(shown(page).locator('[data-testid=invoice-document-status]')).toHaveText('Issued');
});
