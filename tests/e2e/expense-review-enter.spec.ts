// EXPENSE-F04 with the keyboard: in the review of an expense, Enter on an option of «Pago» only picks it and Enter in
// the date only opens its calendar; Enter in a text field confirms the expense.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';

const KEY = `enter-${Date.now()}`;
let id = '';

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  psql(`insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total,
    withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure,
    reading_attempts, created_at, updated_at) values (gen_random_uuid(), 'receipt', 'to_review', 'Kiosco ${KEY}', '', '',
    current_date, 1250, 0, '', false, 'e2e/${KEY}.pdf', '${KEY}.pdf', 'application/pdf', 100, md5('${KEY}a') || md5('${KEY}b'),
    '', 1, now(), now())`);
  id = psql(`select id from expense_expense where file_key = 'e2e/${KEY}.pdf'`).trim();
});

test.afterAll(() => forgetExpenses([KEY]));

function confirmations(page: Page): string[] {
  const sent: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/api/expense/expenses/confirm')) sent.push(request.url());
  });
  return sent;
}

function picked(page: Page): Promise<string> {
  return shown(page).getByTestId('expense-form-paid').evaluate((segment) => String((segment as HTMLIonSegmentElement).value));
}

function statusAndPaid(): string {
  return psql(`select status || ' ' || paid from expense_expense where id = '${id}'`).trim();
}

test('EXPENSE-F04: Enter on an option of «Pago» only picks it, and in the date it opens the calendar', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, `/expense/expenses/${id}`);
  const sent = confirmations(page);
  await expect.poll(() => picked(page)).toBe('false');

  await shown(page).getByTestId('expense-form-paid').locator('ion-segment-button').first().locator('button').focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => picked(page)).toBe('true');

  await shown(page).locator('[data-testid="expense-form-date"] input').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('ion-popover.ep-picker-field__popover--date')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('ion-popover.ep-picker-field__popover--date')).toBeHidden();

  await settled(page);
  expect(sent).toEqual([]);
  expect(statusAndPaid()).toBe('to_review false');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await settled(page);
    expect(await horizontalOverflow(page), size.label).toBe(0);
    await capture(page, `expense-review-enter-${size.label}`);
  }
  await saveSessionForTheSweep(context);
  await context.close();
});

test('EXPENSE-F04: Enter in a text field confirms the expense with the option picked', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, `/expense/expenses/${id}`);
  await shown(page).getByTestId('expense-form-paid').locator('ion-segment-button').first().click();
  await shown(page).locator('[data-testid="expense-form-supplier"] input').focus();
  const confirming = page.waitForRequest((request) => request.url().includes('/api/expense/expenses/confirm'));
  await page.keyboard.press('Enter');
  await confirming;
  await expect.poll(statusAndPaid).toBe('confirmed true');
  await context.close();
});
