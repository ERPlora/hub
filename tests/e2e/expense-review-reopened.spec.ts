// flow: EXPENSE-F04, EXPENSE-F08
// Ionic keeps the review of an expense mounted under the screens opened over it (the Panel from «Ver balance», Expenses
// from «Mis apps») and shows that same page when the expense is opened again. «Todo revisado» belongs to the moment
// the last expense of the queue is confirmed: the expense opened again from the list shows its page. And the summary
// counts every expense confirmed in the run, also one whose review had been opened and left before.
import { expect, type Page, test } from '@playwright/test';

import { expenseToReview, forgetExpenses } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { shown, testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { A } from './stack';
import { openFromMyApps } from './topbar';

const RUN = Date.now();
const KEYS = { last: `reopened-last-${RUN}`, first: `reopened-first-${RUN}`, second: `reopened-second-${RUN}` };
const SUPPLIERS = { last: `Último ${RUN}`, first: `Primero ${RUN}`, second: `Segundo ${RUN}` };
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

test('EXPENSE-F04: «Todo revisado» counts both expenses confirmed in a row, also the one opened and left before', async ({ browser }) => {
  const first = expenseToReview(KEYS.first, 'receipt', SUPPLIERS.first);
  expenseToReview(KEYS.second, 'receipt', SUPPLIERS.second);
  const { context, page } = await localOwner(browser, SIZE, { language: 'es' });
  try {
    await saveSessionForTheSweep(context);
    await listOf(page, String(RUN));
    await openRow(page, SUPPLIERS.first);
    await expect(testid(page, 'expense-form')).toBeVisible(LOADS);
    await openFromMyApps(page, 'Gastos');
    await expect(page).toHaveURL(/\/expense\/expenses(\?|$)/);
    await openRow(page, SUPPLIERS.second);
    await testid(page, 'expense-confirm').click(LOADS);
    await expect(page).toHaveURL(`${A}/expense/expenses/${first}`);
    await testid(page, 'expense-confirm').click(LOADS);
    const complete = testid(page, 'expense-review-complete');
    await expect(complete).toContainText('2 gastos registrados');
    await expect(complete).toContainText('24,20');
  } finally {
    await context.close();
  }
});
