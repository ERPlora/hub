// What the agenda has to show and did not. «By professional · Day» stretches past the calendar's hours to an appointment
// booked outside them, at both ends, and offers no slot there. Start, Complete, No-show and Cancel say the state the
// appointment is left in, at every size: on a phone the list folds «Status» away.
// flow: APPOINTMENT-F01, APPOINTMENT-F05, APPOINTMENT-F07, APPOINTMENT-F08, APPOINTMENT-F09
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { aMonday, bookFor, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { pickDay } from './date-time-fields';
import { hostPage, login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll, post, rowAction, settled } from './service-helpers';
import { A } from './stack';
import { paintedOnTop, toastWithId } from './toast-helpers';

const TAG = 'E2E Sight';
const DAY = aMonday(5);
/** A Monday gone by: a no-show is only marked once the time has passed. */
const PAST = aMonday(-7);

test.beforeEach(() => cleanSalonAndCards(TAG));
test.afterAll(() => cleanSalonAndCards(TAG));

/** A cut of a professional who also works outside the calendar's hours (08:00 to 20:00) on `day`. */
async function salon(context: BrowserContext, day: string) {
  const { service, member } = await openForACut(context, TAG, day, 'López', { open_time: '06:00', close_time: '23:00' });
  let phone = Date.now() % 100_000_000;
  const book = async (name: string, time: string): Promise<string> => {
    const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${TAG} ${name}`, phone: `6${String(phone++).padStart(8, '0')}` });
    return (await bookFor(context, { customer, service, member }, `${day}T${time}`)).id;
  };
  return { member, book };
}

async function goTo(page: Page, day: string, view: 'list' | 'staff'): Promise<void> {
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
  await shown(page).locator(`[data-testid=appointment-toolbar-view-${view}]`).click();
}

test('APPOINTMENT-F01 — the day by professional shows an appointment before and after the calendar’s hours, and offers no slot there', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { next: '/appointment/agenda', viewport: { width: 1440, height: 900 } });
  try {
    const { member, book } = await salon(context, DAY);
    const early = await book('Eva', '07:00');
    const late = await book('Lucía', '20:30');
    await goTo(page, DAY, 'staff');
    const view = shown(page);
    const lane = view.locator(`[data-testid=appointment-grid-lane][data-lane="${member.id}"]`);
    const block = (id: string) => lane.locator(`[data-testid=appointment-grid-appointment][data-id="${id}"]`);
    for (const { label, width, height } of REVIEW_SIZES) {
      await page.setViewportSize({ width, height });
      for (const [name, id] of [['early', early], ['late', late]] as const) {
        await block(id).scrollIntoViewIfNeeded();
        await expect(block(id), `${name} at ${label}`).toBeInViewport({ ratio: 0.95 });
        await noHorizontalScroll(page, `${name} ${label}`);
        await capture(page, `appointment-day-${name}-${label}`);
      }
    }
    const times = await lane.locator('[data-testid=appointment-grid-slot]').evaluateAll((slots) => slots.map((slot) => (slot as HTMLElement).dataset.time ?? ''));
    expect([times[0], times.at(-1)! < '20:00']).toEqual(['08:00', true]);
  } finally {
    await context.close();
  }
});

test('APPOINTMENT-F05, F07, F08, F09 — the list says the state each action leaves the appointment in', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 375, height: 667 }, hasTouch: true, locale: 'en-US' });
  const page = await context.newPage();
  try {
    await login(page, A, '/appointment/agenda');
    const { book } = await salon(context, PAST);
    const served = await book('Lucía', '10:00');
    const missed = await book('Marta', '11:00');
    const called = await book('Nuria', '12:00');
    await goTo(page, PAST, 'list');
    const at = async (width: number, height: number): Promise<void> => {
      await page.setViewportSize({ width, height });
      await settled(page);
    };
    const says = async (id: string, name: string, status: string, label: string): Promise<void> => {
      const said = toastWithId(page, 'appointment-agenda-outcome').filter({ hasText: `${TAG} ${name}'s appointment: ${label}.` });
      await expect(said).toBeInViewport({ ratio: 1 });
      expect(await paintedOnTop(said)).toBe(true);
      expect(psql(`select status from appointment_appointment where id = '${id}'`)).toBe(status);
      await noHorizontalScroll(page, label);
      await capture(page, `appointment-list-${status}-${page.viewportSize()!.width}x${page.viewportSize()!.height}`);
    };
    await rowAction(page, 'appointment-list', served, 'start');
    await says(served, 'Lucía', 'in_progress', 'In progress');
    await rowAction(page, 'appointment-list', served, 'complete');
    await says(served, 'Lucía', 'completed', 'Completed');
    await at(820, 1180);
    await rowAction(page, 'appointment-list', missed, 'no_show');
    await says(missed, 'Marta', 'no_show', 'No-show');
    await at(1440, 900);
    await rowAction(page, 'appointment-list', called, 'cancel');
    await page.locator('ion-modal[data-testid=appointment-cancel] [data-testid=appointment-cancel-submit]').click();
    await says(called, 'Nuria', 'cancelled', 'Cancelled');
  } finally {
    await context.close();
  }
});
