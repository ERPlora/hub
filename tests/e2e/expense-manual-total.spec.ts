// EXPENSE-F06: filling in by hand an expense that could not be read, its total follows the VAT lines less the
// withholding while it is not typed by hand, with no «El total no cuadra», and confirming keeps that total.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, horizontalOverflow, testid } from './page-on-view';
import { psql } from './psql';
import { settled } from './still';

const KEY = `manual-total-${Date.now()}`;
const keyAt = (width: number) => `${KEY}-${width}`;
const ids: Record<number, string> = {};

test.describe.configure({ mode: 'serial' });
appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  for (const { width } of FLEET_SIZES) {
    const key = keyAt(width);
    ids[width] = psql(`insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date,
      total, withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure,
      reading_attempts, created_at, updated_at) values (gen_random_uuid(), 'invoice', 'to_review', 'Asesoría ${key}', '',
      'M-${width}', current_date, 0, 0, '', true, 'e2e/${key}.pdf', '${key}.pdf', 'application/pdf', 100,
      md5('${key}a') || md5('${key}b'), 'unavailable', 1, now(), now()) returning id`).trim().split('\n')[0];
  }
});

test.afterAll(() => {
  psql(`delete from expense_expensetaxline where expense_id in (${Object.values(ids).map((id) => `'${id}'`).join(', ')})`);
  forgetExpenses(FLEET_SIZES.map(({ width }) => keyAt(width)));
});

/** Types into a field as a person does, tapping it first: that tap also ends the double tap of the «+» before it, so
 *  the next «+» adds another line. */
async function typeInto(page: Page, id: string, value: string): Promise<void> {
  const input = testid(page, id).locator('input');
  await input.click();
  await input.fill(value);
}

async function expectTotalWithoutWarning(page: Page, total: string): Promise<void> {
  await expect(testid(page, 'expense-form-total').locator('input')).toHaveValue(total);
  await expect(testid(page, 'expense-form').getByText('El total no cuadra')).toHaveCount(0);
}

for (const size of FLEET_SIZES) {
  test(`EXPENSE-F06: the total follows the VAT lines typed by hand, at ${size.width}x${size.height}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, size, `/expense/expenses/${ids[size.width]}`);
    // A busy machine can take its time to load the review: what is timed is the form once it is there.
    await expect(testid(page, 'expense-form-total').locator('input')).toHaveValue('0,00', { timeout: 60_000 });

    await testid(page, 'expense-vat-add').click();
    await typeInto(page, 'expense-vat-base-0', '200');
    await typeInto(page, 'expense-vat-rate-0', '10');
    await testid(page, 'expense-vat-add').click();
    await typeInto(page, 'expense-vat-base-1', '50');
    await expectTotalWithoutWarning(page, '280,50');
    await typeInto(page, 'expense-form-withholding-amount', '22,50');
    await expectTotalWithoutWarning(page, '258,00');

    await settled(page);
    expect(await horizontalOverflow(page), `${size.width}`).toBe(0);
    await capture(page, `expense-manual-total-${size.width}x${size.height}`);
    await saveSessionForTheSweep(context);

    const confirmed = page.waitForResponse((response) => response.url().includes('/api/expense/expenses/confirm'));
    await testid(page, 'expense-confirm').click();
    expect((await confirmed).status()).toBe(200);
    expect(psql(`select status || ' ' || total from expense_expense where id = '${ids[size.width]}'`).trim()).toBe('confirmed 25800');
    await context.close();
  });
}
