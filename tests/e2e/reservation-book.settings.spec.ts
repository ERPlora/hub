// Reservations in Chrome (apps/reservation/WORKBOOK.md): how the book is set up. The owner reads the day's occupancy,
// adds a slot and blocks a date in Availability, each in its own tab with its table alone filling the screen, changes
// the default duration and has new reservations confirmed by themselves in Settings (F01–F05). Every screen in three
// viewports, one capture per flow
// (`APP-RESERVATION-<flow>-<width>`). The book itself is reservation-book.spec.ts; what both make and take away,
// reservation-book-helpers.ts.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { pickDay, pickTime } from './date-time-fields';
import { bookByApi, DAYS, openTheBookAroundTheFile, SENTINEL, shots, SOON, TAG, TODAY, VIEWPORTS } from './reservation-book-helpers';
import { ownerPage, rowAction } from './service-helpers';
import { discardChanges } from './unsaved-back-helpers';

openTheBookAroundTheFile();

// flow: RESERVATION-F05, RESERVATION-F02, RESERVATION-F01
test('Availability: the day’s occupancy, a blocked date and a slot added and removed, each in its own tab', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/availability');
  try {
    const view = shown(page);
    // It opens on «Occupancy», whose table is the only one on the screen.
    await expect(view.locator('[data-testid=reservation-availability-views-occupancy]')).toHaveClass(/segment-button-checked/);
    await pickDay(page, view.locator('[data-testid=reservation-availability-date]'), SOON.date);
    await expect(view.locator('[data-testid=reservation-availability-hours]')).toContainText('12:00 AM');
    const occupancy = view.locator('[data-testid=reservation-availability-occupancy-row]').first();
    await expect(occupancy).toContainText('12:00 AM–11:59 PM');
    await expect(view.locator('[data-testid^=reservation-availability-slots], [data-testid^=reservation-availability-blocked]')).toHaveCount(0);

    // Block a far date for an event (Christmas Eve of next year, within the calendar's reach), in its tab.
    await view.locator('[data-testid=reservation-availability-views-blocked]').click();
    await expect(page).toHaveURL(/\/reservation\/availability\?view=blocked$/);
    await view.locator('[data-testid=reservation-availability-blocked-add]').click();
    const blockForm = page.locator('[data-testid=reservation-blocked-form]');
    await pickDay(page, blockForm.locator('[data-testid=reservation-blocked-form-date]'), `${Number(TODAY.date.slice(0, 4)) + 1}-12-24`);
    await blockForm.locator('[data-testid=reservation-blocked-form-reason] input').fill(`${TAG} event`);
    await blockForm.locator('[data-testid=reservation-blocked-form-submit]').click();
    await expect(blockForm).toBeHidden();
    const blocked = view.locator('[data-testid=reservation-availability-blocked-row]', { hasText: `${TAG} event` });
    await expect(blocked).toContainText('Whole day');
    await shots(page, 'RESERVATION-F02', async () => {
      await expect(blocked).toBeVisible();
    });

    // A slot on a weekday the run left free, in its tab.
    const free = [0, 1, 2, 3, 4, 5, 6].find((weekday) => DAYS.every((day) => day.weekday !== weekday))!;
    await view.locator('[data-testid=reservation-availability-views-slots]').click();
    await expect(page).toHaveURL(/\/reservation\/availability\?view=slots$/);
    await view.locator('[data-testid=reservation-availability-slots-add]').click();
    const slotForm = page.locator('[data-testid=reservation-slot-form]');
    await slotForm.locator('[data-testid=reservation-slot-form-day_of_week]').click();
    const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    await page.locator('ion-popover').getByText(names[free], { exact: true }).click();
    for (const [end, time] of [['start', '03:00'], ['end', '04:00']]) await pickTime(page, slotForm.locator(`[data-testid=reservation-slot-form-${end}_time]`), time);
    await slotForm.locator('[data-testid=reservation-slot-form-max_reservations] input').fill(String(SENTINEL));
    await slotForm.locator('[data-testid=reservation-slot-form-submit]').click();
    await expect(slotForm).toBeHidden();
    const slot = view.locator('[data-testid=reservation-availability-slots-row]', { hasText: '3:00 AM' });
    await expect(slot).toContainText('4:00 AM');
    await shots(page, 'RESERVATION-F01', async () => {
      await expect(slot).toBeVisible();
    });
    // Another one that overlaps it is refused under «From» with the hours as the list writes them, in 12 hours.
    await view.locator('[data-testid=reservation-availability-slots-add]').click();
    await slotForm.locator('[data-testid=reservation-slot-form-day_of_week]').click();
    await page.locator('ion-popover').getByText(names[free], { exact: true }).click();
    for (const [end, time] of [['start', '03:30'], ['end', '05:00']]) await pickTime(page, slotForm.locator(`[data-testid=reservation-slot-form-${end}_time]`), time);
    await slotForm.locator('[data-testid=reservation-slot-form-submit]').click();
    const overlaps = slotForm.getByText('That slot overlaps another one of the same day (3:00 AM–4:00 AM).');
    await expect(overlaps).toBeVisible();
    await shots(page, 'RESERVATION-F01-overlap', async () => {
      await expect(overlaps).toBeVisible();
    });
    await discardChanges(page, () => slotForm.locator('[data-testid=reservation-slot-form-cancel]').click());
    await expect(slotForm).toBeHidden();
    const slotId = (await slot.getAttribute('data-id'))!;
    await rowAction(page, 'reservation-availability-slots', slotId, 'remove');
    await page.locator('[data-testid=reservation-availability-remove-slot-submit]').click();
    await expect(slot).toBeHidden();

    await view.locator('[data-testid=reservation-availability-views-blocked]').click();
    const blockedId = (await blocked.getAttribute('data-id'))!;
    await rowAction(page, 'reservation-availability-blocked', blockedId, 'remove');
    await page.locator('[data-testid=reservation-availability-remove-blocked-submit]').click();
    await expect(blocked).toBeHidden();

    await view.locator('[data-testid=reservation-availability-views-occupancy]').click();
    await expect(page).toHaveURL(/\/reservation\/availability$/);
    await shots(page, 'RESERVATION-F05', async () => {
      await expect(view.locator('[data-testid=reservation-availability-occupancy-row]').first()).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

// flow: RESERVATION-F05, RESERVATION-F01, RESERVATION-F02
test('Availability: each tab’s table alone fills the screen; a reload keeps the tab and Back leaves the screen', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/reservations');
  try {
    const view = shown(page);
    await view.locator('[data-testid=tab-availability]').click();
    await expect(page).toHaveURL(/\/reservation\/availability$/);
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const tab of ['slots', 'blocked', 'occupancy']) {
        await view.locator(`[data-testid=reservation-availability-views-${tab}]`).click();
        await expect(view.locator(`[data-testid=reservation-availability-${tab}-row], .data-table .empty-state`).first()).toBeVisible();
        await expect(view.locator('.data-table'), `${tab} at ${viewport.label}`).toHaveCount(1);
        // Above a phone, the one table reaches down to the bottom of the page, under the tabs and the topbar.
        if (viewport.width > 640) await expect.poll(() => gapUnder(page), `${tab} at ${viewport.label}`).toBeLessThanOrEqual(24);
      }
    }
    await view.locator('[data-testid=reservation-availability-views-blocked]').click();
    await page.reload();
    await expect(shown(page).locator('[data-testid=reservation-availability-views-blocked]')).toHaveClass(/segment-button-checked/);
    await expect(shown(page).locator('.data-table')).toHaveCount(1);
    // The tabs replace the address instead of stacking it: the topbar's arrow and the browser's Back (Android's) leave
    // Availability at once, never walking back through its tabs.
    await shown(page).locator('[data-testid=reservation-availability-views-slots]').click();
    await shown(page).locator('[data-testid=topbar-back]').click();
    await expect(page).not.toHaveURL(/\/reservation\/availability/);
    await page.goto('/reservation/availability');
    for (const tab of ['slots', 'blocked']) await shown(page).locator(`[data-testid=reservation-availability-views-${tab}]`).click();
    await expect(page).toHaveURL(/\/reservation\/availability\?view=blocked$/);
    await page.goBack();
    await expect(page).not.toHaveURL(/\/reservation\/availability/);
  } finally {
    await context.close();
  }
});

/** Pixels between the bottom of the shown page's one table and the bottom of its content box. */
async function gapUnder(page: Page): Promise<number> {
  return shown(page).locator('ion-content').first().evaluate((content) => {
    const table = content.querySelector('.data-table');
    return table ? content.getBoundingClientRect().bottom - table.getBoundingClientRect().bottom : Number.POSITIVE_INFINITY;
  });
}

// flow: RESERVATION-F03
test('Settings: the owner changes the default duration and it is kept', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/settings');
  const before = await api<{ default_duration_minutes: number }>(context, A, 'GET', '/reservation/settings');
  try {
    const view = shown(page);
    const duration = view.locator('[data-testid=reservation-settings-default_duration_minutes] input');
    await duration.fill('105');
    await view.locator('[data-testid=reservation-settings-save]').click();
    await expect(view.locator('[data-testid=reservation-settings-saved]')).toContainText('Settings saved.');
    const after = await api<{ default_duration_minutes: number }>(context, A, 'GET', '/reservation/settings');
    expect(after.data.default_duration_minutes).toBe(105);
    await shots(page, 'RESERVATION-F03', async () => {
      await expect(duration).toBeVisible();
    });
  } finally {
    await api(context, A, 'POST', '/reservation/settings', { default_duration_minutes: before.data.default_duration_minutes });
    await context.close();
  }
});

// flow: RESERVATION-F04
test('Settings: with «Confirm new reservations automatically» a new reservation is born Confirmed', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/reservation/settings');
  try {
    const view = shown(page);
    const toggle = view.locator('[data-testid=reservation-settings-auto_confirm]');
    await expect(toggle).toHaveAttribute('aria-checked', 'false');
    await toggle.click();
    await view.locator('[data-testid=reservation-settings-save]').click();
    await expect(view.locator('[data-testid=reservation-settings-saved]')).toContainText('Settings saved.');
    await shots(page, 'RESERVATION-F04', async () => {
      await expect(toggle).toHaveAttribute('aria-checked', 'true');
    });
    const born = await bookByApi(context, `${TAG} Auto`, SOON);
    expect(born.status).toBe('confirmed');
  } finally {
    await api(context, A, 'POST', '/reservation/settings', { auto_confirm: false });
    await context.close();
  }
});
