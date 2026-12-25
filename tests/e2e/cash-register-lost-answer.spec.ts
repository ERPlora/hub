// The answer that records a cash movement or a count is lost on its way in Chrome: the window says that it could not
// be confirmed, «Registrar» again closes it with the one already recorded, and the session has one, its expected cash
// counting it once.
// flow: CASH_REGISTER-F05, CASH_REGISTER-F06
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { sessionsReady } from './cash-register-flows-helpers';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { api } from './hub-api';
import { dialog, fill } from './inventory-helpers';
import { signedInSpanish } from './login';
import { loseTheAnswer } from './lost-answer';
import { FLEET_SIZES } from './page-on-view';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const opened = new Set<string>();

test.afterAll(() => forgetSessions(opened));

/** How many lines or counts of `session` the list at `path` gives. */
async function listed(context: BrowserContext, path: string, session: string): Promise<number> {
  const list = await api<{ total: number }>(context, A, 'GET', `${path}?session_id=${session}`);
  expect(list.status, JSON.stringify(list.data)).toBe(200);
  return list.data.total;
}

/** «Registrar» with its answer lost: the window says so, stays open in the three sizes, and is pressed again. */
async function lostThenAgain(page: Page, window: Locator, path: string, unknown: string, name: string): Promise<void> {
  const said = await loseTheAnswer(page, path);
  const save = window.locator('[data-testid$=-submit]');
  await save.click();
  await expect(window).toContainText(unknown);
  expect(said().status).toBe(201);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await expect(save).toBeInViewport();
    await capture(page, `${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await save.click();
}

/** Signed in in Spanish, a session just opened, its window `action` (movement or count) open on its row; then `check`,
 *  and the browser closed whatever happens. */
async function inWindowOf(
  browser: Browser,
  action: 'movement' | 'count',
  check: (on: { context: BrowserContext; page: Page; session: string; window: Locator }) => Promise<void>,
): Promise<void> {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/cash_register/sessions');
  try {
    const session = await freshSession(context, opened);
    await page.reload();
    await sessionsReady(page);
    await rowAction(page, 'cash-register-sessions', session, action);
    await check({ context, page, session, window: dialog(page, `cash-register-${action}`) });
  } finally {
    await context.close();
  }
}

test('CASH_REGISTER-F05: «Registrar» after a lost answer keeps the movement already recorded', async ({ browser }) => {
  await inWindowOf(browser, 'movement', async ({ context, page, session, window }) => {
    await fill(window, 'cash-register-movement-amount', '10,00');
    await fill(window, 'cash-register-movement-concept', 'Cambio del banco');
    const unknown = 'No hemos podido confirmar si el movimiento se registró. Si vuelves a registrarlo no se duplicará.';
    await lostThenAgain(page, window, '/cash_register/movements', unknown, 'cash-register-movement-lost-answer');

    await expect(toastSaying(page, 'Movimiento de entrada registrado (10,00 €)')).toBeVisible();
    await expect(window).toBeHidden();
    expect(await listed(context, '/cash_register/movements', session)).toBe(1);
    const current = await api<{ session: { expected_balance: number } }>(context, A, 'GET', '/cash_register/sessions/current');
    expect(current.data.session.expected_balance).toBe(2000);
  });
});

test('CASH_REGISTER-F06: «Registrar arqueo» after a lost answer keeps the count already recorded', async ({ browser }) => {
  await inWindowOf(browser, 'count', async ({ context, page, session, window }) => {
    await fill(window, 'cash-register-count-denom-10', '1');
    const unknown = 'No hemos podido confirmar si el arqueo se registró. Si vuelves a registrarlo no se duplicará.';
    await lostThenAgain(page, window, '/cash_register/counts', unknown, 'cash-register-count-lost-answer');

    await expect(toastSaying(page, 'Arqueo registrado · total contado 10,00 €')).toBeVisible();
    await expect(window).toBeHidden();
    expect(await listed(context, '/cash_register/counts', session)).toBe(1);
  });
});
