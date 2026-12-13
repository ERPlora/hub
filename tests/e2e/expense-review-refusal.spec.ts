// EXPENSE-F04 and EXPENSE-F06 in the browser: «Confirmar» with data missing marks each field in red, and each reason
// goes as soon as the person corrects its field; going from «Factura» to «Tique» takes away the reasons of what a
// receipt does not ask for. Nothing is confirmed while something is missing.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';

const KEY = `refusal-${Date.now()}`;
const TO_FILL = 'Rellena esto para confirmar el gasto.';
const ADD_VAT = 'Añade al menos una línea de IVA';
let id = '';

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  psql(`insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total,
    withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure,
    reading_attempts, created_at, updated_at) values (gen_random_uuid(), 'invoice', 'to_review', '', '', '', null, 0, 0,
    '', false, 'e2e/${KEY}.pdf', '${KEY}.pdf', 'application/pdf', 100, md5('${KEY}a') || md5('${KEY}b'), '', 1, now(), now())`);
  id = psql(`select id from expense_expense where file_key = 'e2e/${KEY}.pdf'`).trim();
});

test.afterAll(() => forgetExpenses([KEY]));

/** The Ionic field of the form by its test id: a date's is the ion-input inside its box. */
function field(page: Page, testid: string): Locator {
  return shown(page).locator(`ion-input[data-testid="${testid}"], [data-testid="${testid}"] ion-input`).first();
}

async function expectRefused(page: Page, testid: string, refused: boolean): Promise<void> {
  const host = field(page, testid);
  if (refused) {
    await expect(host).toHaveClass(/ion-invalid/);
    await expect(host.locator('.error-text')).toHaveText(TO_FILL);
  } else {
    await expect(host).not.toHaveClass(/ion-invalid/);
  }
}

test('EXPENSE-F06: each reason goes once its field is corrected, and «Tique» takes away what a receipt does not ask for', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, `/expense/expenses/${id}`);
  await shown(page).getByTestId('expense-confirm').click();
  for (const testid of ['expense-form-supplier', 'expense-form-number', 'expense-form-date']) await expectRefused(page, testid, true);
  await expect(shown(page).getByTestId('expense-form')).toContainText(ADD_VAT);

  await field(page, 'expense-form-supplier').locator('input').fill('Papelería Sol');
  await expectRefused(page, 'expense-form-supplier', false);
  await expectRefused(page, 'expense-form-number', true);

  await shown(page).getByTestId('expense-form-kind').locator('ion-segment-button').nth(1).click();
  await expectRefused(page, 'expense-form-number', false);
  await expect(shown(page).getByTestId('expense-form')).not.toContainText(ADD_VAT);
  await expectRefused(page, 'expense-form-date', true);

  expect(psql(`select status from expense_expense where id = '${id}'`).trim()).toBe('to_review');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await settled(page);
    expect(await horizontalOverflow(page), size.label).toBe(0);
    await capture(page, `expense-review-refusal-${size.label}`);
  }
  await saveSessionForTheSweep(context);
  await context.close();
});
