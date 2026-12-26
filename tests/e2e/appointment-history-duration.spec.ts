// flow: APPOINTMENT-F10, APPOINTMENT-F04 — the history of an appointment whose length changed and its time did not: it says
// the length before and now, and no new time. Everything the run creates is named «e2e Apt Length <stamp>…» and deleted
// before and after it.
import { expect, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { spanishMobile } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { shown } from './page-on-view';
import { stamp } from './sale-helpers';
import { capturedAtSizes, ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';

const TAG = `e2e Apt Length ${stamp()}`;
const DAY = aMonday();

test.beforeAll(() => cleanSalonAndCards(TAG));
test.afterAll(() => cleanSalonAndCards(TAG));

test('the history of a lengthened appointment says how long it was and is', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { service, member } = await openForACut(context, TAG, DAY);
    const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${TAG} Marta`, phone: spanishMobile() });
    const booked = await post<{ id: string }>(context, '/appointment/appointments', {
      customer_id: customer.id,
      services: [{ service_id: service.id }],
      staff_id: member.id,
      start: `${DAY}T17:00`,
    });
    await post(context, '/appointment/appointments/reschedule', { id: booked.id, duration_minutes: 60 }, 200);

    await page.goto(`${A}/appointment/agenda`);
    await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), DAY);
    await rowAction(page, 'appointment-list', booked.id, 'history');
    const history = page.locator('ion-modal[data-testid=appointment-history-modal]');
    await capturedAtSizes(page, 'APPOINTMENT-F10-duration-changed', REVIEW_SIZES, async () => {
      await expect(history).toContainText('Duration changed');
      await expect(history).toContainText('Duration: 30 min → 60 min');
      await expect(history).not.toContainText('New time');
    });
  } finally {
    await context.close();
  }
});
