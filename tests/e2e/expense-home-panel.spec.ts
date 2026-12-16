// flow: EXPENSE-F13
// The balance panel of Expenses on the Home: the period chosen in it, the kind of period the device keeps for the next
// visit (never the period reached with the arrows), and the app's Panel opened on the same period, at the three sizes.
import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { snapAtSizes } from './expense-helpers';
import { hostPage, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;
const ORDINALS = ['1.er', '2.º', '3.er', '4.º'];
const turnedOn: string[] = [];

test.describe.configure({ mode: 'serial' });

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

/** The quarter in course and the one before it, as the panel names them and as the Panel's address says them. */
function quarters(today = new Date()) {
  const index = Math.floor(today.getMonth() / 3) + 1;
  const year = today.getFullYear();
  const [previousYear, previousIndex] = index === 1 ? [year - 1, 4] : [year, index - 1];
  return {
    current: { label: `${ORDINALS[index - 1]} trimestre de ${year}`, code: `${year}-Q${index}` },
    previous: { label: `${ORDINALS[previousIndex - 1]} trimestre de ${previousYear}` },
  };
}

const panelOf = (page: Page) => shown(page).locator('.expense-panel');

async function onHome(page: Page): Promise<void> {
  await page.goto('/');
  await expect(panelOf(page).getByTestId('expense-panel-balance')).toHaveAttribute('data-state', /ready|empty/);
  await panelOf(page).scrollIntoViewIfNeeded();
}

test('EXPENSE-F13: the Home panel reads the quarter chosen in it, keeps it for the next visit and opens the Panel on it', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await signedInSpanish(browser, SIZES[2], '/');
  context.setDefaultTimeout(30_000);
  const { current, previous } = quarters();
  try {
    await onHome(page);
    const panel = panelOf(page);
    const period = panel.getByTestId('expense-period-current');
    const balance = panel.getByTestId('expense-panel-balance');
    await expect(balance).toContainText('Resultado del mes');

    await panel.getByTestId('expense-period-type').click();
    await page.locator('ion-select-popover ion-radio').filter({ hasText: 'Trimestre' }).click();
    await expect(page.locator('ion-select-popover')).toHaveCount(0);
    await expect(period).toHaveText(current.label);
    await expect(balance).toContainText('Resultado del trimestre');
    await expect(balance).toHaveAttribute('data-state', /ready|empty/);
    await snapAtSizes(page, 'expense-home-quarter', 'light', SIZES);
    await page.setViewportSize(SIZES[2]);

    await panel.getByTestId('expense-period-previous').click();
    await expect(period).toHaveText(previous.label);
    await onHome(page);
    await expect(panelOf(page).getByTestId('expense-period-current')).toHaveText(current.label);
    await expect(panelOf(page).getByTestId('expense-panel-balance')).toContainText('Resultado del trimestre');

    await panelOf(page).getByTestId('expense-panel-balance').click();
    await expect(page).toHaveURL(new RegExp(`/expense/dashboard\\?period=${current.code}$`));
    await expect(shown(page).getByTestId('expense-period-current')).toHaveText(current.label);
  } finally {
    await context.close();
  }
});
