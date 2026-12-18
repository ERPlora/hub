// The calendar of a date field moves one month for each tap on its arrows. A tablet repeats a tap about 0.15 s after
// the first, and a person taps «next month» twice to go two months ahead: the second tap came while the calendar was
// still sliding to the first month, and Ionic slid it to that same month again, so two taps moved one. Seen on Tips ›
// Split › Preview › «Day» and on Reservations › Availability › Blocked dates › «Add blocked date» › «Date»; the
// calendar is the same in every date field. By touch, at each size, two quick taps on an arrow move two months.
// flow: TIP-F10 RESERVATION-F02
import { expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { touchTwice } from './click-landing';
import { openPicker, shownMonth } from './date-time-fields';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';

const KEY = 'FIX-HUB-3739-CALENDAR-MONTH';
const APPS = ['sale', 'cash_register', 'staff', 'tip', 'table', 'customer', 'schedule', 'reservation'];

const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext();
  await login(await context.newPage(), A, '/');
  await turnOnMissing(context, A, APPS, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext();
  await login(await context.newPage(), A, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** Two quick taps on «next month» of the open `picker`, then two on «previous month», the second 0.35 s after the
 *  first: two months ahead, then back where it started. */
async function twoMonthsAheadAndBack(page: Page, picker: Locator, shot: string): Promise<void> {
  const start = await shownMonth(picker);

  await touchTwice(page, picker.locator('[part~="next-button"]'));
  await expect.poll(() => shownMonth(picker), { message: 'two taps on «next month» move two months' }).toBe(start + 2);
  await capture(page, shot);

  await touchTwice(page, picker.locator('[part~="previous-button"]'), 350);
  await expect.poll(() => shownMonth(picker), { message: 'two taps on «previous month» move two months' }).toBe(start);
}

/** Tips › Split › Preview, loaded, with the calendar of its «Day» open. */
async function previewDay(page: Page): Promise<Locator> {
  await login(page, A, '/tip/split');
  await shown(page).locator('[data-testid=tip-split-view-preview]').click();
  // The day's field is there while the preview loads, but the table puts it back once the day is loaded.
  await expect(shown(page).locator('[data-testid=tip-split-preview-empty], [data-testid=tip-split-preview-row]').first()).toBeVisible();
  return openPicker(page, shown(page).locator('[data-testid=tip-split-preview-day]'), 'date');
}

/** Reservations › Availability › Blocked dates › «Add blocked date», with the calendar of its «Date» open. */
async function blockedDate(page: Page): Promise<Locator> {
  await login(page, A, '/reservation/availability?view=blocked');
  await shown(page).locator('[data-testid=reservation-availability-blocked-add]').click();
  const form = page.locator('[data-testid=reservation-blocked-form]');
  return openPicker(page, form.locator('[data-testid=reservation-blocked-form-date]'), 'date');
}

const SCREENS = [
  { flow: 'TIP-F10', field: "the preview's day", shot: 'tip-preview', open: previewDay },
  { flow: 'RESERVATION-F02', field: 'a blocked date', shot: 'blocked-date', open: blockedDate },
];

test.use({ hasTouch: true });

for (const screen of SCREENS) {
  for (const size of FLEET_SIZES) {
    const at = `${size.width}x${size.height}`;
    test(`${screen.flow}: two quick taps on an arrow of ${screen.field} move two months (${at})`, async ({ page }) => {
      await page.setViewportSize(size);
      await twoMonthsAheadAndBack(page, await screen.open(page), `${KEY}-${screen.shot}-${at}`);
    });
  }
}
