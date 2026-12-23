// «Sale lines in no shift» on a phone (CASH_REGISTER-F17): its window lists 50 lines and, at the end of its scroll, the
// rest, and opening it leaves nothing in the browser's console. More than 50 sales are charged with the drawer closed;
// what this file makes is deleted after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { cashRegisterAroundTheFile, charge, closeByApi, closeLeftOpen, current, openByApi, sessionsReady } from './cash-register-flows-helpers';
import { settings } from './cash-register-helpers';
import { capture } from './captures';
import { scrollListToEnd } from './infinite-scroll-helpers';
import { dialog } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { collectProblems } from './problems';
import { A } from './stack';

const PAGE = 50;
const SALES = PAGE + 5;

cashRegisterAroundTheFile();

async function openTheWindow(page: Page): Promise<Locator> {
  await sessionsReady(page);
  // The notice, not its window (they share the name).
  await shown(page).locator('div[data-testid=cash-register-unassigned] [data-testid=cash-register-unassigned-view]').click();
  const list = dialog(page, 'cash-register-unassigned');
  await expect(list.locator('.data-table__row').first()).toBeVisible();
  return list;
}

test('CASH_REGISTER-F17: on a phone the window loads every line at the end of its scroll, with a clean console', async ({ page, context }) => {
  test.setTimeout(240_000);
  await login(page, A, '/cash_register/sessions');
  await closeLeftOpen(context);
  await closeByApi(context, await openByApi(context, 1000), 1000);
  await settings(context, { enable_cash_register: false });
  try {
    for (let i = 0; i < SALES; i += 1) await charge(context, 'card');
  } finally {
    await settings(context, { enable_cash_register: true });
  }
  const lines = (await current(context)).unassigned_count;
  expect(lines).toBeGreaterThanOrEqual(SALES);

  const problems = await collectProblems(page);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await page.reload();
    const list = await openTheWindow(page);
    await expect(list.locator('.data-table__row')).toHaveCount(PAGE);
    expect((await problems()).console).toEqual([]);
    await capture(page, `CASH_REGISTER-F17-window-${size.width}x${size.height}`);
    if (size.width <= 640) {
      for (let shownLines = PAGE; shownLines < lines; ) {
        await scrollListToEnd(list);
        shownLines = Math.min(shownLines + PAGE, lines);
        await expect(list.locator('.data-table__row')).toHaveCount(shownLines);
      }
      await capture(page, `CASH_REGISTER-F17-window-end-${size.width}x${size.height}`);
    }
    await list.locator('[data-testid=cash-register-unassigned-done]').click();
    await expect(list).toBeHidden();
  }
  expect((await problems()).console).toEqual([]);
});
