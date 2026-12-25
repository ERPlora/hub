// flow: APPOINTMENT-F25 — appointments whose professional left stay «Unassigned»; once cancelled or completed they can
// no longer be given one, yet the agenda kept warning that they had no professional. The notice counts only those that
// can still be assigned, and goes once none is left.
import { expect, type Page, test } from '@playwright/test';

import { aMonday, bookACut, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, post } from './service-helpers';

const TAG = 'E2E Closed';
const DAY = aMonday(6);
const AGENDA = `/appointment/agenda?date=${DAY}`;

let live = '';

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, AGENDA);
  try {
    const cut = await openForACut(context, TAG, DAY);
    const book = (customer: string, time: string) => bookACut(context, { tag: TAG, day: DAY, ...cut, customer, time });
    const [cancelled, completed, open] = [await book('Lucía', '10:00'), await book('Marta', '11:00'), await book('Sara', '12:00')];
    // Their professional left, as Staff's termination leaves them.
    psql(`update appointment_appointment set staff_id = null where id in ('${cancelled.id}', '${completed.id}', '${open.id}')`);
    await post(context, '/appointment/appointments/cancel', { id: cancelled.id }, 200);
    await post(context, '/appointment/appointments/complete', { id: completed.id }, 200);
    live = open.id;
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

const notice = (page: Page) => shown(page).locator('[data-testid=appointment-agenda-unassigned]');

for (const size of REVIEW_SIZES) {
  test(`APPOINTMENT-F25 at ${size.label}: the notice counts only the unassigned appointment that can still get a professional`, async ({
    browser,
  }) => {
    const { context, page } = await ownerPage(browser, AGENDA, size);
    try {
      await expect(notice(page)).toContainText('1 appointment has no professional');
      await capture(page, `APPOINTMENT-F25-unassigned-notice-${size.label}`, { animations: 'disabled' });
    } finally {
      await context.close();
    }
  });
}

test('APPOINTMENT-F25: once the last one is cancelled, the notice goes', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, AGENDA);
  try {
    await expect(notice(page)).toBeVisible();
    await post(context, '/appointment/appointments/cancel', { id: live }, 200);
    await page.reload();
    await expect(shown(page).locator('[data-testid=appointment-list-row]').first()).toBeVisible();
    await expect(notice(page)).toHaveCount(0);
  } finally {
    await context.close();
  }
});
