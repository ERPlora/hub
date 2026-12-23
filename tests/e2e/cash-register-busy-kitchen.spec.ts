// CASH_REGISTER-F08 with a busy kitchen: its whole board does not fit in a live answer, and the close window still
// counts every ticket not served, follows it live and asks before closing.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { cashRegisterAroundTheFile, closeLeftOpen, detailOf, LABEL, openByApi, sessionsReady } from './cash-register-flows-helpers';
import { dialog, fill } from './inventory-helpers';
import { rowAction } from './service-helpers';

/** The most a live answer may take (`live.sse.MAX_RESULT_BYTES`). */
const LIVE_LIMIT = 256 * 1024;

interface Board {
  cooking_count: number;
  ready_count: number;
}

cashRegisterAroundTheFile();

test('CASH_REGISTER-F08: the close counts every ticket of a kitchen too busy for a live answer', async ({ page, context }) => {
  await login(page, A, '/cash_register/sessions');
  await closeLeftOpen(context);
  const id = await openByApi(context, 10000);
  const items = Array.from({ length: 35 }, (_, n) => ({ name: `Grilled sea bass with potatoes ${n}`, notes: 'No salt, sauce on the side' }));
  const tickets: string[] = [];
  for (let n = 0; n < 40; n += 1) {
    const made = await api<{ id: string }>(context, A, 'POST', '/kitchen/tickets', { label: `${LABEL} T${n}`, items });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
    tickets.push(made.data.id);
  }
  const board = (await api<Board>(context, A, 'GET', '/kitchen/board')).data;
  expect(JSON.stringify(board).length).toBeGreaterThan(LIVE_LIMIT);
  const unserved = board.cooking_count + board.ready_count;

  await page.reload();
  await sessionsReady(page);
  await rowAction(page, 'cash-register-sessions', id, 'close');
  const close = dialog(page, 'cash-register-close');
  const review = close.locator('[data-testid=cash-register-review]');
  const kitchen = review.locator('[data-testid=cash-register-review-kitchen]');
  await expect(kitchen).toContainText(new RegExp(`(Kitchen tickets not served|Comandas sin servir): ${unserved}\\b`));
  await expect(review).not.toContainText(/could not be checked|No se ha podido comprobar/);
  // One cancelled in the kitchen leaves the review of the window that is open.
  const cancelled = await api(context, A, 'POST', '/kitchen/tickets/cancel', { ticket_id: tickets[0] });
  expect(cancelled.status, JSON.stringify(cancelled.data)).toBe(200);
  await expect(kitchen).toContainText(new RegExp(`: ${unserved - 1}\\b`));

  await fill(close, 'cash-register-close-counted', '100');
  const submit = close.locator('[data-testid=cash-register-close-submit]');
  await submit.click();
  await expect(close.locator('[data-testid=cash-register-review-confirm]')).toBeVisible();
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await expect(kitchen).toBeVisible();
    await capture(page, `cash-register-busy-kitchen-${size.label}`);
  }
  expect((await detailOf(context, id)).status).toBe('open');
  await submit.click();
  await expect(close).toBeHidden();
  expect((await detailOf(context, id)).status).toBe('closed');
});
