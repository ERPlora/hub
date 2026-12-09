// An invoice that charges no VAT (a foreign supplier's, an exempt one): the reading proposes it at 0 % and it is
// confirmed as it comes; one kept with no VAT rate at all says what to add, and with a rate at 0 % it is confirmed.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import type { Provider } from './assistant-provider';
import { documentPdf } from './expense-helpers';
import { hostPage, signedInSpanish } from './login';
import { relayPassAndWait } from './outbox-relay';
import { shown } from './page-on-view';
import { seededProvider } from './provider-helpers';
import { psql } from './psql';
import { A } from './stack';

const turnedOn: string[] = [];
let provider: Provider | undefined;

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  provider = await seededProvider();
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  try {
    const { context } = await hostPage(browser, A);
    await turnOffTurnedOn(context, A, turnedOn);
    await context.close();
  } finally {
    await provider?.close();
  }
});

/** Uploads the invoice `name` (the e2e's provider reads it with no VAT row) and gives its id once it is to review. */
async function readInvoice(page: Page, context: BrowserContext, name: string): Promise<string> {
  const pdf = await documentPdf(context, name);
  const uploaded = page.waitForResponse((response) => response.url().includes('/api/expense/expenses/upload') && response.status() === 200);
  await shown(page).getByTestId('expense-file-input').setInputFiles({ name, mimeType: 'application/pdf', buffer: pdf });
  await uploaded;
  await relayPassAndWait('a');
  expect(psql(`select status from expense_expense where file_name = '${name}'`)).toBe('to_review');
  return psql(`select id from expense_expense where file_name = '${name}'`);
}

function field(page: Page, testid: string): Locator {
  return shown(page).getByTestId(testid).locator('input');
}

function statusOf(id: string): string {
  return psql(`select status from expense_expense where id = '${id}'`);
}

/** Confirms the open expense with a number of its own, so that no other run's invoice looks like it. */
async function confirmWithNumber(page: Page, number: string): Promise<void> {
  await field(page, 'expense-form-number').fill(number);
  await shown(page).getByTestId('expense-confirm').click();
}

test('EXPENSE-F03/F04: an invoice read without VAT comes with a rate at 0 % and is confirmed as it comes', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  try {
    const id = await readInvoice(page, context, 'expense-no-vat.pdf');
    await page.goto(`/expense/expenses/${id}`);
    await expect(field(page, 'expense-vat-base-0')).toHaveValue('121,00');
    await expect(field(page, 'expense-vat-rate-0')).toHaveValue(/^0(\.00)?$/);
    await expect(field(page, 'expense-vat-tax-0')).toHaveValue('0,00');
    await confirmWithNumber(page, 'NO-VAT-PROPOSED');
    await expect.poll(() => statusOf(id)).toBe('confirmed');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F04: an invoice with no VAT rate says what to add and is confirmed with one at 0 %', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, { width: 1280, height: 1000 }, '/expense/expenses');
  context.setDefaultTimeout(30_000);
  try {
    const id = await readInvoice(page, context, 'expense-no-vat-rates.pdf');
    // Like an invoice read before a rate at 0 % was proposed: it has no VAT rate at all.
    psql(`delete from expense_expensetaxline where expense_id = '${id}'`);
    await page.goto(`/expense/expenses/${id}`);
    await expect(shown(page).getByTestId('expense-form')).toBeVisible();
    await expect(shown(page).getByTestId('expense-vat-base-0')).toHaveCount(0);
    await confirmWithNumber(page, 'NO-VAT-BY-HAND');
    await expect(shown(page).getByTestId('expense-vat-error')).toHaveText('Añade al menos un tipo de IVA. Si la factura no lleva IVA, pon 0 %.');
    expect(statusOf(id)).toBe('to_review');
    await shown(page).getByTestId('expense-vat-add').click();
    await field(page, 'expense-vat-base-0').fill('121,00');
    await expect(field(page, 'expense-vat-tax-0')).toHaveValue('25,41');
    await field(page, 'expense-vat-rate-0').fill('0');
    await expect(field(page, 'expense-vat-tax-0')).toHaveValue('0,00');
    await shown(page).getByTestId('expense-confirm').click();
    await expect.poll(() => statusOf(id)).toBe('confirmed');
    expect(psql(`select base || '|' || rate || '|' || tax from expense_expensetaxline where expense_id = '${id}'`)).toBe('12100|0.00|0');
  } finally {
    await context.close();
  }
});
