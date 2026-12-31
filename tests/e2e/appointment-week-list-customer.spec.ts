// flow: APPOINTMENT-F27
// The agenda's «List · Week», in English, at the three sizes: every row says its day, its time and its customer, the
// customer beside the time on a phone too, as the day's list does; there the row's «Edit» waits in «⋮» beside «Charge».
// What it makes is «E2E Week List …», removed before and after with the customers' cards: short words, as a customer's
// name has, since a long one breaks beside the time on a phone.
import { expect, type Page, test } from '@playwright/test';

import { aMonday, bookACut, cleanSalonAndCards, openForACut, openTheDay, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { ownerPage } from './service-helpers';

const TAG = 'E2E Week List';
const MONDAY = aMonday();
const WEDNESDAY = new Date(Date.parse(`${MONDAY}T00:00:00Z`) + 2 * 86_400_000).toISOString().slice(0, 10);
const WEEK = `/appointment/agenda?view=list&span=week&date=${MONDAY}`;
const BOOKINGS = [
  { day: MONDAY, time: '10:00', customer: 'Lucía', says: '10:00 AM' },
  { day: WEDNESDAY, time: '12:30', customer: 'Carmen', says: '12:30 PM' },
] as const;
const booked: string[] = [];

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const cut = await openForACut(context, TAG, MONDAY);
    await openTheDay(context, TAG, WEDNESDAY);
    for (const { day, time, customer } of BOOKINGS) booked.push((await bookACut(context, { tag: TAG, ...cut, day, time, customer })).id);
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

const rowOf = (page: Page, id: string) => shown(page).locator(`[data-testid=appointment-list-row][data-id="${id}"]`);
const dayOf = (day: string): string =>
  new Intl.DateTimeFormat('en-US', { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`)).replace(/[.,]/g, '');

for (const size of REVIEW_SIZES) {
  test(`APPOINTMENT-F27 at ${size.label}: each row of the week says its day, its time and its customer`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, WEEK, size);
    try {
      for (const [index, { day, customer, says }] of BOOKINGS.entries()) {
        const row = rowOf(page, booked[index]);
        await expect(row.locator('[data-column=start]')).toHaveText(`${dayOf(day)} · ${says}`, { useInnerText: true });
        await expect(row.locator('[data-column=customer_name]')).toHaveText(`${TAG} ${customer}`, { useInnerText: true });
      }
      const first = rowOf(page, booked[0]);
      const time = await first.locator('[data-column=start]').boundingBox();
      const customer = await first.locator('[data-column=customer_name]').boundingBox();
      expect(customer && time && customer.x >= time.x + time.width - 1, 'the customer sits right of the time').toBe(true);
      if (size.width < 400) {
        await expect(first.locator('[data-testid$="-edit"]'), 'on a phone «Edit» waits in «⋮»').toHaveCount(0);
        await expect(first.locator('[data-testid$="-menu"]')).toBeVisible();
      }
      await capture(page, `APPOINTMENT-F27-week-list-customer-${size.label}`);
    } finally {
      await context.close();
    }
  });
}
