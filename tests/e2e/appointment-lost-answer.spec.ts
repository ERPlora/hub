// flow: APPOINTMENT-F12, APPOINTMENT-F16
// The answer of a new repeating appointment and of a new block lost on its way in Chrome (hub#4538), the connection cut
// after the server made it. The window says that it could not be confirmed, and pressing again closes it with what the
// first try made: one series whose dates are booked once, and one block repeated on its days once. What this file makes
// is deleted after it.
import { expect, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { pickCustomer } from './customer-helpers';
import { pickDay, pickTime } from './date-time-fields';
import { saveSessionForTheSweep } from './login';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, pick, post } from './service-helpers';
import { toastWithId } from './toast-helpers';

const TAG = `E2E Lostapt ${Date.now().toString(36)}`;
const DAY = aMonday(6);

let cast!: { service: { id: string; name: string }; member: { id: string; full_name: string }; customer: { id: string; name: string } };

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { service, member } = await openForACut(context, TAG, DAY);
    const customer = await post<{ id: string; name: string }>(context, '/customer/customers', {
      name: `${TAG} Lucía`,
      phone: `6${String(Date.now()).slice(-8)}`,
    });
    cast = { service, member, customer };
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

test('APPOINTMENT-F12: «Create repeating appointment» after a lost answer creates the series once and books it once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
    await shown(page).locator('[data-testid=appointment-series-add]').click();
    const form = page.locator('ion-modal[data-testid=series-form]');
    await pickCustomer(page, form, cast.customer);
    await pick(page, 'series-form-service-add', TAG, cast.service.name);
    await pick(page, 'series-form-staff', TAG, cast.member.full_name);
    await pickDay(page, form.locator('[data-testid=series-form-start_date]'), DAY);
    await pickTime(page, form.locator('[data-testid=series-form-time]'), '10:00');
    await form.locator('[data-testid=series-form-max_occurrences] input').fill('1');
    const submit = form.locator('[data-testid=series-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: form.locator('[data-testid=series-form-error]') },
      {
        path: '/appointment/recurring',
        status: 201,
        said: 'We couldn’t confirm whether the repeating appointment was created. Creating it again won’t create it twice.',
        capture: 'series-form',
      },
    );
    await expect(form).toBeHidden();
    await expect(toastWithId(page, 'appointment-series-outcome')).toContainText('Nothing new to book: its appointment was already booked');
    const series = `select id from appointment_recurring where customer_id = '${cast.customer.id}'`;
    expect(psql(`select count(*) from (${series}) as made`)).toBe('1');
    expect(psql(`select count(*) from appointment_appointment where recurring_id in (${series}) and deleted_at is null`)).toBe('1');
  } finally {
    await context.close();
  }
});

test('APPOINTMENT-F16: «Block» after a lost answer blocks the days once', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, `/appointment/agenda?date=${DAY}`);
  try {
    await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
    await shown(page).locator('[data-testid=appointment-agenda-block]').click();
    const dialog = page.locator('[data-testid=appointment-block]');
    await expect(dialog).toBeVisible();
    await dialog.locator('[data-testid=appointment-block-title] input').fill(`${TAG} Training`);
    // Hers alone: a block of the whole business would close those days to the other files of the run.
    await pick(page, 'appointment-block-staff', TAG, cast.member.full_name);
    await dialog.locator('[data-testid=appointment-block-all-day]').click();
    await dialog.locator('[data-testid=appointment-block-repeats]').click();
    await page.locator('ion-popover.select-popover ion-radio').filter({ hasText: 'Every day' }).click();
    await expect(page.locator('ion-popover.select-popover')).toBeHidden();
    const next = new Date(`${DAY}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    await pickDay(page, dialog.locator('[data-testid=appointment-block-until]'), next.toISOString().slice(0, 10));
    const submit = dialog.locator('[data-testid=appointment-block-submit]');
    await pressedTwice(
      page,
      { submit, notice: dialog.locator('[data-testid=appointment-block-error]') },
      {
        path: '/appointment/blocked_times',
        status: 201,
        said: 'We couldn’t confirm whether the time was blocked. Blocking it again won’t block it twice.',
        capture: 'appointment-block',
      },
    );
    await expect(dialog).toBeHidden();
    await expect(toastWithId(page, 'appointment-agenda-outcome')).toContainText('Time blocked.');
    const title = `title = '${TAG} Training'`;
    expect(psql(`select count(*) from appointment_blockedtime where ${title}`)).toBe('2');
    expect(psql(`select count(*) from appointment_blockedtimeseries where ${title}`)).toBe('1');
  } finally {
    await context.close();
  }
});
