// flow: EXPENSE-F10
// The figures over the Expenses list, in Chrome. Four documents of the run's own supplier: one confirmed that fell due
// yesterday, one confirmed not due yet, one confirmed and paid of 1.234.567,89 €, and one still to review. Searched by
// that supplier, the strip adds up what the list shows, every amount whole inside its card in every size; «Pending
// payment», «Overdue» and «Spent» leave in the list what they add up and, tapped again, show them all; paid elsewhere,
// the overdue one leaves the figures by itself. What it creates is deleted.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { expenseToReview, forgetExpenses, insertExpense } from './expense-helpers';
import { api } from './hub-api';
import { listStrip } from './list-figures';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

const RUN = `figures-${Date.now()}`;
const SUPPLIER = `Cifras ${RUN}`;
const KEYS = { late: `${RUN}-late`, soon: `${RUN}-soon`, paid: `${RUN}-paid`, review: `${RUN}-review` };
const ROW = '[data-testid=expense-table-row]';
const FIGURES = ['spent', 'unpaid', 'overdue'];
const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];

appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => {
  insertExpense(KEYS.late, `F-${RUN}-1`, { supplier: SUPPLIER, due: 'current_date - 1' });
  insertExpense(KEYS.soon, `F-${RUN}-2`, { supplier: SUPPLIER, total: 5000, due: 'current_date + 30' });
  insertExpense(KEYS.paid, `F-${RUN}-3`, { supplier: SUPPLIER, total: 123456789 });
  psql(`update expense_expense set paid = true where file_key = 'e2e/${KEYS.paid}.pdf'`);
  expenseToReview(KEYS.review, 'invoice', SUPPLIER);
});
test.afterAll(() => forgetExpenses(Object.values(KEYS)));

const strip = listStrip('expense-list-figures', ROW, FIGURES);

test('EXPENSE-F10: the figures over the list add up what it shows, whole in every size, and filter it', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize(SIZES[2]);
  await login(page, A, `/expense/expenses?period=all&search=${encodeURIComponent(SUPPLIER)}`);
  await saveSessionForTheSweep(page.context());
  await expect(shown(page).locator(ROW)).toHaveCount(4);
  // 121.00 + 50.00 + 1,234,567.89 spent; the one to review is not confirmed yet; only yesterday's is overdue.
  await expect(strip.value(page, 'spent')).toHaveText('€1,234,738.89');
  await expect(strip.value(page, 'unpaid')).toHaveText('€171.00');
  await expect(strip.value(page, 'overdue')).toHaveText('€121.00');
  await expect(strip.figure(page, 'overdue').locator('.ep-stat-card__note')).toHaveText('1 expense');
  for (const key of FIGURES) await expect(strip.figure(page, key)).toHaveAttribute('aria-pressed', 'false');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await strip.fits(page);
    await capture(page, `APP-EXPENSE-EXPENSE-F10-figures-${size.width}`);
  }

  await strip.pick(page, 'unpaid', { count: 2, status: 'unpaid' });
  await strip.figure(page, 'unpaid').click();
  await expect(shown(page).locator(ROW)).toHaveCount(4);

  await strip.pick(page, 'overdue', { count: 1, status: 'overdue' });
  // The status is what the strip picks: its figures stay those of the whole search.
  await expect(strip.value(page, 'spent')).toHaveText('€1,234,738.89');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await expect(shown(page).locator(ROW)).toHaveCount(1);
    await capture(page, `APP-EXPENSE-EXPENSE-F10-figures-overdue-${size.width}`);
  }

  await strip.pick(page, 'spent', { count: 3, status: 'confirmed' });

  // Paid elsewhere, the overdue one leaves the figures by itself.
  const late = psql(`select id from expense_expense where file_key = 'e2e/${KEYS.late}.pdf'`).trim();
  const marked = await api(page.context(), A, 'POST', '/expense/expenses/mark_paid', { id: late });
  expect(marked.status, JSON.stringify(marked.data)).toBe(200);
  await expect(strip.value(page, 'overdue')).toHaveText('€0.00');
  await expect(strip.value(page, 'unpaid')).toHaveText('€50.00');
});
