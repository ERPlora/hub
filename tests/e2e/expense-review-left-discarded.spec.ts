// flow: EXPENSE-F04
// A correction of an expense discarded on the way out through «Mis apps» is gone when that expense is opened again: Ionic
// keeps the review of the expense under the screens opened after it, and opening the same expense again shows that same
// page. It opens as saved, as the owner of `a`, in Spanish, at the fleet's three sizes. The expenses carry the run's key
// and go away around the file.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openFromMyApps } from './topbar';
import { question } from './unsaved-back-helpers';

const RUN = `left-${Date.now()}`;
const keyOf = (label: string) => `${RUN}-${label}`;
const supplierOf = (label: string) => `Descartado ${RUN} ${label}`;
const LABELS = FLEET_SIZES.map((size) => `${size.width}x${size.height}`);

appsOnForTheFile(['expense']);
test.beforeAll(() => LABELS.forEach((label) => expenseToReview(keyOf(label), 'invoice', supplierOf(label))));
test.afterAll(() => forgetExpenses(LABELS.map(keyOf)));

const supplierField = (page: Page) => shown(page).locator('[data-testid=expense-form-supplier] input');

/** From the list of Expenses, the review of the expense of `supplier`. */
async function openExpense(page: Page, supplier: string): Promise<void> {
  await shown(page).locator('[data-testid=expense-table-row]', { hasText: supplier }).click();
  await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
}

for (const [n, size] of FLEET_SIZES.entries()) {
  const label = LABELS[n];

  test(`EXPENSE-F04 a correction discarded on the way out is gone when the expense is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const supplier = supplierOf(label);
    const { context, page } = await signedInSpanish(browser, size, `/expense/expenses?search=${encodeURIComponent(supplier)}`);
    await saveSessionForTheSweep(context);
    await openExpense(page, supplier);
    await expect(supplierField(page)).toHaveValue(supplier);
    await supplierField(page).fill('Endesa');

    await openFromMyApps(page, 'Impuestos');
    await question(page).locator('.ep-form-modal__submit').click();
    await page.waitForURL(/\/tax\//);
    await openFromMyApps(page, 'Gastos');
    await page.waitForURL(/\/expense\/expenses(\?.*)?$/);
    await openExpense(page, supplier);

    await expect(supplierField(page)).toHaveValue(supplier);
    await capture(page, `expense-review-after-discard-${label}`);
    await context.close();
  });
}
