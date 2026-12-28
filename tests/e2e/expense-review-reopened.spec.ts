// flow: EXPENSE-F08
// Ionic keeps the review of an expense mounted under the screens opened over it (the Panel from «Ver balance») and shows
// that same page when the expense is opened again. «Todo revisado» belongs to the moment the last expense of the queue
// is confirmed: the expense opened again from the list shows its page.
import { expect, type Page, test } from '@playwright/test';

import { expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { shown, testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const RUN = Date.now();
const KEYS = { last: `reopened-last-${RUN}` };
const SUPPLIERS = { last: `Último ${RUN}` };
const ROW = '[data-testid=expense-table-row]';
const SIZE = { width: 384, height: 800 };
const LOADS = { timeout: 30_000 };

appsOnForTheFile(['invoice', 'expense']);
test.describe.configure({ timeout: 180_000 });

test.afterEach(() => forgetExpenses(Object.values(KEYS)));

/** The list of every expense whose supplier holds `search`, opened once: the rest of the visit stays in the app. */
async function listOf(page: Page, search: string): Promise<void> {
  await page.goto(`${A}/expense/expenses?period=all&search=${encodeURIComponent(search)}`);
}

/** The review of `supplier`'s expense, opened from the list on view. */
async function openRow(page: Page, supplier: string): Promise<void> {
  await shown(page).locator(ROW).filter({ hasText: supplier }).click(LOADS);
  await expect(page).toHaveURL(/\/expense\/expenses\/[0-9a-f-]{36}$/);
}

test('EXPENSE-F08: the last expense confirmed opens again from the list with its page, not «Todo revisado»', async ({ browser }) => {
  expenseToReview(KEYS.last, 'receipt', SUPPLIERS.last);
  const { context, page } = await localOwner(browser, SIZE, { language: 'es' });
  try {
    await listOf(page, SUPPLIERS.last);
    await openRow(page, SUPPLIERS.last);
    await testid(page, 'expense-confirm').click(LOADS);
    await expect(testid(page, 'expense-review-complete')).toContainText('Todo revisado');
    await testid(page, 'expense-review-balance').click();
    await expect(page).toHaveURL(/\/expense\/dashboard/);
    await testid(page, 'tab-expenses').click();
    await expect(page).toHaveURL(/\/expense\/expenses(\?|$)/);
    await openRow(page, SUPPLIERS.last);
    await expect(testid(page, 'expense-registry')).toBeVisible(LOADS);
    await expect(testid(page, 'expense-review-complete')).toHaveCount(0);
  } finally {
    await context.close();
  }
});
