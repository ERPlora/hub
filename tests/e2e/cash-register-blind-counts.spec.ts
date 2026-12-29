// CASH_REGISTER-F07 on the open detail: turning the blind count on takes a colleague's count and the sales away from the
// employee who is looking, without a reload, and closing the session brings them back.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { hostPage, login } from './login';
import { shown } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import {
  cashRegisterAroundTheFile,
  charge,
  closeByApi,
  closeLeftOpen,
  detailReady,
  openByApi,
} from './cash-register-flows-helpers';
import { settings } from './cash-register-helpers';
import { fleetShots } from './printing-helpers';

cashRegisterAroundTheFile();

test('CASH_REGISTER-F07: the owner\'s count leaves the employee\'s open detail when the blind count is turned on', async ({ page, context, browser }) => {
  await login(page, A, '/cash_register/sessions');
  await closeLeftOpen(context);
  await settings(context, { require_blind_count: false });
  const id = await openByApi(context, 10000);
  await charge(context);
  // The owner's count adds up to the expected (100.00 of float and 12.10 sold); the employee's is their own.
  const count = async (by: typeof context, total: number): Promise<void> => {
    const added = await api(by, A, 'POST', '/cash_register/counts', { total });
    expect(added.status, JSON.stringify(added.data)).toBe(201);
  };
  await count(context, 11210);
  const cashier = await hostPage(browser, A, { next: `/cash_register/sessions/${id}`, credentials: EMPLOYEE });
  let closed = false;
  try {
    await detailReady(cashier.page);
    await count(cashier.context, 9900);
    const counts = shown(cashier.page).locator('[data-testid=cash-register-session-counts-item]');
    const movements = shown(cashier.page).locator('[data-testid=cash-register-session-movements-row]');
    await expect(counts).toHaveCount(2);
    await expect(counts.first()).toContainText(/112[.,]10/);
    await expect(movements).toHaveCount(1);

    await settings(context, { require_blind_count: true });
    await expect(counts).toHaveCount(1);
    await expect(counts).toContainText(/99[.,]00/);
    await expect(movements).toHaveCount(0);
    await expect(shown(cashier.page).locator('ion-content').first()).not.toContainText(/112[.,]10/);
    await fleetShots(cashier.page, 'cash-register-blind-counts', detailReady);

    // The employee closes it, so the closed shift is one of theirs.
    await closeByApi(cashier.context, id, 11210);
    closed = true;
    await expect(counts).toHaveCount(2);
    await expect(movements).toHaveCount(1);
  } finally {
    await settings(context, { require_blind_count: false });
    if (!closed) await closeByApi(context, id, 11210);
    await cashier.context.close();
  }
});
