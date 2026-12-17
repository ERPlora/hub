// flow: EXPENSE-F12, EXPENSE-F13
// A period that has not started yet, reached with the arrow from the month in course: its reason goes under the
// period picker and the Panel says there is no data, never a failed load with a Retry that cannot help. What is pending
// payment and the next due dates are of any date: they stay, in the Panel and in the Home's panel.
import { expect, type Page, test } from '@playwright/test';

import { forgetExpenses, insertExpense, snapAtSizes } from './expense-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 1000 },
] as const;
const RUN = `not-started-${Date.now()}`;
const SUPPLIER = `Gas ${RUN}`;

appsOnForTheFile(['invoice', 'expense']);

test.beforeAll(() => insertExpense(RUN, `F-${RUN}`, { supplier: SUPPLIER, due: 'current_date - 1' }));
test.afterAll(() => forgetExpenses([RUN]));

/** What «Pending payment» says once it has loaded: of any date, so the same in any period. */
async function pendingPayment(page: Page): Promise<string> {
  const card = shown(page).getByTestId('expense-balance-payable');
  await expect(card).toHaveAttribute('data-state', 'ready');
  return card.innerText();
}

test('EXPENSE-F12: the month after the one in course says under the picker that it has not started, with nothing to retry', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/expense/dashboard');
  context.setDefaultTimeout(30_000);
  try {
    await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'ready');
    const pending = await pendingPayment(page);
    await saveSessionForTheSweep(context);
    await shown(page).getByTestId('expense-period-next').click();

    await expect(shown(page).getByTestId('expense-period-error')).toHaveText('Ese periodo aún no ha empezado.');
    await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'empty');
    await expect(shown(page).getByTestId('expense-report-months-chart')).toHaveAttribute('data-state', 'empty');
    await expect(shown(page).getByTestId('expense-balance-retry')).toHaveCount(0);
    await expect(shown(page).getByText('No se pudo cargar')).toHaveCount(0);
    expect(await pendingPayment(page)).toBe(pending);
    const upcoming = shown(page).getByTestId('expense-report-upcoming');
    await expect(upcoming.getByText(SUPPLIER)).toBeVisible();
    await expect(upcoming.getByText('No hay próximos vencimientos')).toHaveCount(0);
    await snapAtSizes(page, 'expense-period-not-started', 'light', SIZES);

    await page.setViewportSize(SIZES[2]);
    await shown(page).getByTestId('expense-period-previous').click();
    await expect(shown(page).getByTestId('expense-period-error')).toHaveCount(0);
    await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'ready');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F13: on the Home, the month after the one in course says under the picker that it has not started and keeps what is pending', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/');
  context.setDefaultTimeout(30_000);
  try {
    const panel = shown(page).locator('.expense-panel');
    await expect(panel.getByTestId('expense-panel-balance')).toHaveAttribute('data-state', 'ready');
    const payable = panel.getByTestId('expense-panel-payable');
    await expect(payable).not.toContainText('—');
    const pending = await payable.innerText();
    await panel.getByTestId('expense-period-next').click();

    await expect(panel.getByTestId('expense-period-error')).toHaveText('Ese periodo aún no ha empezado.');
    await expect(panel.getByTestId('expense-panel-balance')).toHaveAttribute('data-state', 'empty');
    const notice = await panel.getByTestId('expense-period-error').boundingBox();
    const card = await panel.getByTestId('expense-panel-balance').boundingBox();
    expect(card!.y - (notice!.y + notice!.height), 'the reason stands apart from the card').toBeGreaterThanOrEqual(8);
    await expect(panel.getByText('No se pudo cargar')).toHaveCount(0);
    await expect(panel.getByText('No tienes permiso')).toHaveCount(0);
    await expect(payable).toHaveText(pending);
    await panel.scrollIntoViewIfNeeded();
    await snapAtSizes(page, 'expense-home-period-not-started', 'light', SIZES);
  } finally {
    await context.close();
  }
});
