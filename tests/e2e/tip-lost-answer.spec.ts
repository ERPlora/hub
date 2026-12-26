// flow: TIP-F05 TIP-F12
// The answer of a tip and of a payout lost on its way in Chrome (hub#4538), the connection cut after the server recorded
// it, with the drawer open: cash to the pool, and a part of what is pending paid in cash. The window says that it could
// not be confirmed, and pressing again closes it with what the first try recorded: the money enters the drawer once and
// leaves it once. What this file makes is deleted after it, and the drawer and the apps go back as they were.
import { expect, type Page, test } from '@playwright/test';

import { turnOnMissing } from './app-commands';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { api } from './hub-api';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { ownerPage, rowAction } from './service-helpers';
import { A } from './stack';
import { pickSelect } from './tax-helpers';
import { saleWithTip, splitSpecGone } from './tip-helpers';

const TAG = `E2E Lost tip ${stamp()}`;
const turnedOn: string[] = [];
const opened = new Set<string>();
let started: string;
let session: string;
let ana: string;

test.beforeAll(async ({ browser }) => {
  started = new Date().toISOString();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip'], turnedOn);
  session = await freshSession(context, opened);
  ana = (await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: TAG, last_name: 'Gil' })).data.id;
  await saleWithTip(context, { name: TAG, sku: `E2E-LOST-TIP-${stamp()}` }, ana, 600);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  await splitSpecGone(browser, { tag: TAG, started, members: [ana], turnedOn });
  forgetSessions(opened);
});

/** What Tips moved in cash in the open drawer, `in` or `out`, in cents, one after another. */
const moved = (type: 'in' | 'out'): string =>
  psql(`select coalesce(string_agg(amount::text, ',' order by created_at), '') from cash_register_movement where session_id = '${session}' and app = 'tip' and method_type = 'cash' and type = '${type}'`);

/** The window `testid` sent with its answer lost and then again: it closes. */
async function sentTwice(page: Page, testid: string, lost: { path: string; said: string }): Promise<void> {
  const at = { submit: page.locator(`[data-testid=${testid}-submit]`), notice: page.locator(`[data-testid=${testid}-error]`) };
  await pressedTwice(page, at, { ...lost, status: 201, capture: testid });
  await expect(at.submit).toBeHidden();
}

test('TIP-F05: «Save» after a lost answer puts the cash in the pool, and in the drawer, once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/tip/tips');
  try {
    await shown(page).locator('[data-testid=tip-list-add]').click();
    await page.locator('[data-testid=tip-form-target-pool]').click();
    await page.locator('[data-testid=tip-form-amount] input').fill('12');
    await sentTwice(page, 'tip-form', {
      path: '/tip/tips',
      said: 'We couldn’t confirm whether the tip was recorded. Saving again won’t record it twice.',
    });
    expect(moved('in')).toBe('1200');
  } finally {
    await context.close();
  }
});

test('TIP-F12: «Pay» after a lost answer pays the part once and takes it out of the drawer once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/tip/report');
  try {
    await pickSelect(page, shown(page).locator('[data-testid=tip-report-by]'), /^(To pay|Por pagar)$/);
    await rowAction(page, 'tip-report', ana, 'pay');
    await page.locator('[data-testid=tip-payout-amount] input').fill('2');
    await sentTwice(page, 'tip-payout', {
      path: '/tip/payouts',
      said: 'We couldn’t confirm whether the tips were paid. Paying again won’t pay them twice.',
    });
    expect(moved('out')).toBe('200');
    expect(psql(`select count(*) || '/' || sum(amount) from tip_payout where member_id = '${ana}'`)).toBe('1/200');
  } finally {
    await context.close();
  }
});
