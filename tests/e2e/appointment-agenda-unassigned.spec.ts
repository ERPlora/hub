// The agenda's slots that hand the new appointment no professional (APPOINTMENT-F01, F27), in Chrome against hub `a`: in
// «By professional», a slot of «Unassigned» or of a professional who no longer takes appointments says only when it
// books, never «Book with Unassigned», and the new appointment opens with the professional still to pick; a bookable
// professional's slot keeps her name. Day and Week, in the three sizes.
// flow: APPOINTMENT-F01
import { expect, type Page, test } from '@playwright/test';

import { aMonday, bookFor, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, post } from './service-helpers';

const TAG = 'E2E Nobody';
const DAY = aMonday(5);
const MONDAY = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(
  Date.parse(`${DAY}T00:00:00Z`),
);

let ana!: { id: string; full_name: string };
let bea!: { id: string; full_name: string };

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const cut = await openForACut(context, TAG, DAY);
    ana = cut.member;
    bea = await post(context, '/staff/members', { first_name: `${TAG} Bea`, last_name: 'Ruiz' });
    await post(context, '/service/assignments/assign', { service_id: cut.service.id, member_id: bea.id }, 200);
    const customer = await post<{ id: string }>(context, '/customer/customers', {
      name: `${TAG} Lucía`,
      phone: `6${String(Date.now()).slice(-8)}`,
    });
    await bookFor(context, { customer, service: cut.service, member: bea }, `${DAY}T10:00`);
    const left = await bookFor(context, { customer, service: cut.service, member: ana }, `${DAY}T11:00`);
    // Bea no longer takes appointments: her column stays for the one she keeps.
    await post(context, '/staff/members/update', { id: bea.id, is_bookable: false }, 200);
    // An appointment whose professional left, as Staff's termination leaves it.
    psql(`update appointment_appointment set staff_id = null where id = '${left.id}'`);
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

const slot = (page: Page, lane: string) =>
  shown(page).locator(`[data-testid=appointment-grid-slot][data-lane="${lane}"][data-time="09:00"]`);

const plus = (page: Page, lane: string) =>
  shown(page).locator(`[data-testid=appointment-week-cell][data-lane="${lane}"][data-day="${DAY}"] [data-testid=appointment-week-book]`);

for (const size of REVIEW_SIZES) {
  test(`APPOINTMENT-F01 — Unassigned and whoever takes no bookings name no one, and book with the professional to pick · ${size.label}`, async ({
    browser,
  }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', size);
    try {
      await page.goto(`/appointment/agenda?date=${DAY}`);
      await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
      await expect(slot(page, 'unassigned')).toHaveAttribute('aria-label', 'Book at 9:00 AM');
      await expect(slot(page, bea.id)).toHaveAttribute('aria-label', 'Book at 9:00 AM');
      await expect(slot(page, ana.id)).toHaveAttribute('aria-label', `Book with ${ana.full_name} at 9:00 AM`);
      await capture(page, `APPOINTMENT-F01-unassigned-day-${size.label}`, { animations: 'disabled' });

      await shown(page).locator('[data-testid=appointment-toolbar-span-week]').click();
      for (const lane of ['unassigned', bea.id]) {
        await expect(plus(page, lane)).toHaveAttribute('aria-label', `Book on ${MONDAY}`);
        await expect(plus(page, lane)).toHaveAttribute('title', `Book on ${MONDAY}`);
      }
      await expect(plus(page, ana.id)).toHaveAttribute('title', `Book with ${ana.full_name} on ${MONDAY}`);
      await capture(page, `APPOINTMENT-F27-unassigned-week-${size.label}`, { animations: 'disabled' });

      // Tapped, the menu names only the time and the new appointment opens with no professional chosen.
      await shown(page).locator('[data-testid=appointment-toolbar-span-day]').click();
      await slot(page, 'unassigned').scrollIntoViewIfNeeded();
      await slot(page, 'unassigned').click();
      await expect(page.locator('[data-testid=appointment-slot-menu]')).toHaveAttribute('aria-label', '9:00 AM');
      await page.locator('[data-testid=appointment-slot-menu-book]').click();
      const form = page.locator('ion-modal[data-testid=appointment-form]');
      await expect(form).toBeVisible();
      await expect(form.locator('[data-testid=appointment-form-staff] input')).toHaveValue('');
      await capture(page, `APPOINTMENT-F01-unassigned-form-${size.label}`, { animations: 'disabled' });
    } finally {
      await context.close();
    }
  });
}
