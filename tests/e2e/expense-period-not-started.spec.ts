// flow: EXPENSE-F12
// A period that has not started yet, reached with the arrow from the month in course: its reason goes under the
// period picker and the Panel says there is no data, never a failed load with a Retry that cannot help.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { snapAtSizes } from './expense-helpers';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 1000 },
] as const;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A, { next: '/expense/dashboard' });
  await turnOnMissing(context, A, ['invoice', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('EXPENSE-F12: the month after the one in course says under the picker that it has not started, with nothing to retry', async ({ browser }) => {
  test.setTimeout(180_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/expense/dashboard');
  context.setDefaultTimeout(30_000);
  try {
    await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'ready');
    await saveSessionForTheSweep(context);
    await shown(page).getByTestId('expense-period-next').click();

    await expect(shown(page).getByTestId('expense-period-error')).toHaveText('Ese periodo aún no ha empezado.');
    await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'empty');
    await expect(shown(page).getByTestId('expense-report-months-chart')).toHaveAttribute('data-state', 'empty');
    await expect(shown(page).getByTestId('expense-balance-retry')).toHaveCount(0);
    await expect(shown(page).getByText('No se pudo cargar')).toHaveCount(0);
    await snapAtSizes(page, 'expense-period-not-started', 'light', SIZES);

    await page.setViewportSize(SIZES[2]);
    await shown(page).getByTestId('expense-period-previous').click();
    await expect(shown(page).getByTestId('expense-period-error')).toHaveCount(0);
    await expect(shown(page).getByTestId('expense-balance-expenses')).toHaveAttribute('data-state', 'ready');
  } finally {
    await context.close();
  }
});
