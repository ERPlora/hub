// flow: RESERVATION-F06, RESERVATION-F14
// The answer of a new reservation and of a waitlist entry lost on its way in Chrome (hub#4538), the connection cut after
// the server made it. The window says that it could not be confirmed, and pressing again closes it with what the first
// try made: the reservation at its table is not refused as taken by itself, and the guest is on the waitlist once. What
// this file makes goes with the book's own clean-up.
import { expect, test } from '@playwright/test';

import { pickDay, pickTime } from './date-time-fields';
import { saveSessionForTheSweep } from './login';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { openTheBookAroundTheFile, SOON, SOON_TIME, TAG, ZONE } from './reservation-book-helpers';
import { ownerPage, pick } from './service-helpers';

openTheBookAroundTheFile();

test('RESERVATION-F06: «Reserve» at a table after a lost answer books the guest once', async ({ browser }) => {
  const guest = `${TAG} Lost Ana`;
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    await saveSessionForTheSweep(context);
    await shown(page).locator('[data-testid=reservation-list-add]').click();
    const form = page.locator('[data-testid=reservation-form]');
    await form.locator('[data-testid=reservation-form-guest_name] input').fill(guest);
    await form.locator('[data-testid=reservation-form-guest_phone] input').fill(`6${String(Date.now()).slice(-8)}`);
    await pickDay(page, form.locator('[data-testid=reservation-form-date]'), SOON.date);
    await pickTime(page, form.locator('[data-testid=reservation-form-time]'), SOON_TIME);
    await pick(page, 'reservation-form-table', '51', `51 (${ZONE})`);
    const submit = form.locator('[data-testid=reservation-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: form.locator('[data-testid=reservation-form-error]') },
      {
        path: '/reservation/reservations',
        status: 201,
        said: 'We couldn’t confirm whether the reservation was made. Booking again won’t book it twice.',
        capture: 'reservation-form',
      },
    );
    await expect(form).toBeHidden();
    expect(psql(`select count(*) from reservation_reservation where guest_name = '${guest}' and not is_deleted`)).toBe('1');
  } finally {
    await context.close();
  }
});

test('RESERVATION-F14: «Add to waitlist» after a lost answer puts the guest on it once', async ({ browser }) => {
  const guest = `${TAG} Lost Luis`;
  const { context, page } = await ownerPage(browser, '/reservation/waitlist');
  try {
    await saveSessionForTheSweep(context);
    await shown(page).locator('[data-testid=reservation-waitlist-add]').click();
    const form = page.locator('[data-testid=reservation-waitlist-form]');
    await form.locator('[data-testid=reservation-waitlist-form-guest_name] input').fill(guest);
    await pickDay(page, form.locator('[data-testid=reservation-waitlist-form-date]'), SOON.date);
    await pickTime(page, form.locator('[data-testid=reservation-waitlist-form-preferred_time]'), SOON_TIME);
    const submit = form.locator('[data-testid=reservation-waitlist-form-submit]');
    await pressedTwice(
      page,
      { submit, notice: form.locator('[data-testid=reservation-waitlist-form-error]') },
      {
        path: '/reservation/waitlist',
        status: 201,
        said: 'We couldn’t confirm whether the guest was added to the waitlist. Adding again won’t put them on it twice.',
        capture: 'reservation-waitlist-form',
      },
    );
    await expect(form).toBeHidden();
    expect(psql(`select count(*) from reservation_waitlistentry where guest_name = '${guest}' and not is_deleted`)).toBe('1');
  } finally {
    await context.close();
  }
});
