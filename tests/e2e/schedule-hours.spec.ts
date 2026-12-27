// Schedules → Hours and Settings in Chrome (SCHEDULE-F01, F02, F03, F08, F09; apps/schedule/WORKBOOK.md).
// The owner of hub `a` finds the default week (Monday to Friday 09:00–18:00, weekend closed) with the
// yellow notice, edits Monday into a split shift, sees two overlapping intervals refused under the
// intervals (422), confirms the week (the notice goes), makes the week start on Sunday in Settings and
// finds the table opening on Sunday. An employee reads the week without editing. Screenshots in the three
// viewports. The week and the settings the hub had before the file are put back after it (`afterAll`).
import { expect, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { FLEET_SIZES, shown, testid } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { pickTime } from './date-time-fields';
import { DEFAULT_WEEK, noHorizontalScroll, restoreWeek, rowTexts, snapshotWeek, VIEWPORTS, weekReady } from './schedule-helpers';
import { openRowUnder } from './opened-row';
import { capturedAtSizes, REVIEW_SIZES } from './service-helpers';

/** What the hub had before this file: its rows as INSERT statements, read in `beforeAll`. */
let before: string[] = [];

test.beforeAll(() => {
  before = snapshotWeek();
  psql(DEFAULT_WEEK);
});
test.afterAll(() => {
  restoreWeek(before);
});

test('SCHEDULE-F01–F03: the default week, a split Monday, an overlap refused, the week confirmed', async ({ page, context }) => {
  await login(page, A, '/schedule/hours');
  await weekReady(page);
  const view = shown(page);
  const rows = await rowTexts(page);
  expect(rows[0]).toContain('Monday');
  expect(rows[0]).toContain('9:00 AM–6:00 PM');
  expect(rows[5]).toContain('Closed');
  await expect(view.locator('[data-testid=schedule-hours-default-week]')).toContainText('These are default opening hours we set up for you.');
  await page.screenshot({ path: shot('schedule-hours-default-1280') });

  // Monday: a split shift, 10:00–14:00 and 17:00–20:00.
  await view.locator('[data-testid=schedule-hours-row-0-edit]').click();
  const dialog = page.locator('ion-modal[data-testid=schedule-day-form]');
  await expect(dialog.locator('ion-title')).toHaveText('Edit hours — Monday');
  const time = (edge: 'open' | 'close', line: number) => page.locator(`[data-testid=schedule-day-form-intervals-${edge}-${line}]`);
  await pickTime(page, time('open', 0), '10:00');
  await pickTime(page, time('close', 0), '14:00');
  await page.locator('[data-testid=schedule-day-form-intervals-add]').click();
  await pickTime(page, time('open', 1), '13:00');
  await pickTime(page, time('close', 1), '20:00');
  await page.locator('[data-testid=schedule-day-form-submit]').click();
  // Overlapping: refused under the intervals (422), the dialog stays with what was typed.
  await expect(page.locator('[data-testid=schedule-day-form-intervals-error]')).toContainText('Two intervals overlap');
  await page.screenshot({ path: shot('schedule-hours-422-1280') });
  // Corrected, the reason goes at once, before «Save day» (hub#3322).
  await pickTime(page, time('open', 1), '17:00');
  await expect(page.locator('[data-testid=schedule-day-form-intervals-error]')).toBeHidden();
  await capturedAtSizes(page, 'SCHEDULE-F02-corrected', REVIEW_SIZES, () => expect(dialog).toBeVisible());
  await page.locator('[data-testid=schedule-day-form-submit]').click();
  await expect(dialog).toBeHidden();
  await expect(view.locator('[data-testid=schedule-hours-row]').first()).toContainText('10:00 AM–2:00 PM · 5:00 PM–8:00 PM');
  // Saving a day confirms the week: the notice goes.
  await expect(view.locator('[data-testid=schedule-hours-default-week]')).toHaveCount(0);

  // Server-side evidence: Monday holds both intervals.
  const week = await api<{ confirmed: boolean; days: { weekday: number; intervals: { open_time: string }[] }[] }>(context, A, 'GET', '/schedule/week');
  expect(week.data.confirmed).toBe(true);
  expect(week.data.days[0].intervals.map((i) => i.open_time)).toEqual(['10:00:00', '17:00:00']);
});

test('SCHEDULE-F03: «Yes, these are my hours» confirms the default week without moving an hour', async ({ page, context }) => {
  psql(DEFAULT_WEEK);
  await login(page, A, '/schedule/hours');
  await weekReady(page);
  const before = await rowTexts(page);
  const notice = shown(page).locator('[data-testid=schedule-hours-default-week]');
  await expect(notice).toBeVisible();
  // The notice keeps clear of the table under it, as in the other lists (12 px or more).
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await weekReady(page);
    const gap = async () => {
      const [above, table] = await Promise.all([notice.boundingBox(), shown(page).locator('.data-table').boundingBox()]);
      return table!.y - (above!.y + above!.height);
    };
    await expect.soft.poll(gap, { message: `the notice and the table at ${size.width}`, timeout: 3_000 }).toBeGreaterThanOrEqual(12);
    await capture(page, `schedule-hours-default-week-gap-${size.width}x${size.height}`);
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  await weekReady(page);
  await notice.locator('[data-testid=schedule-hours-confirm-week]').click();
  await expect(notice).toHaveCount(0);
  expect(await rowTexts(page)).toEqual(before);
  const week = await api<{ confirmed: boolean }>(context, A, 'GET', '/schedule/week');
  expect(week.data.confirmed).toBe(true);
});

test('SCHEDULE-F08, F09: the business zone, and a week that starts on Sunday', async ({ page }) => {
  await login(page, A, '/schedule/settings');
  const view = shown(page);
  await expect(view.locator('[data-testid=schedule-settings-timezone]')).toContainText('Madrid (Central European Time)');
  await view.locator('[data-testid=schedule-settings-week-start]').click();
  await page.locator('ion-popover ion-radio', { hasText: 'Sunday' }).click();
  await expect(page.locator('ion-popover.select-popover')).toHaveCount(0);
  await view.locator('[data-testid=schedule-settings-save]').click();
  await expect(view.locator('[data-testid=schedule-settings-saved]')).toHaveText('Saved');
  await page.screenshot({ path: shot('schedule-settings-1280') });
  await page.goto(`${A}/schedule/hours`);
  await weekReady(page);
  expect((await rowTexts(page))[0]).toContain('Sunday');
});

test('An employee does not open the hours: «No access» by its address, with no edit', async ({ page }) => {
  psql(DEFAULT_WEEK);
  await login(page, A, '/schedule/hours', EMPLOYEE);
  // Not in an employee's menu: the business's hours are set up by whoever runs it (BASE-F118).
  await expect(testid(page, 'no-access')).toBeVisible();
  await expect(shown(page).locator('[data-testid=schedule-hours-row-0-edit]')).toHaveCount(0);
});

test('Hours and Settings in the three viewports: no horizontal scroll; on a phone each day says whether it opens and its hours wait under the row', async ({ page }) => {
  await login(page, A, '/schedule/hours');
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${A}/schedule/hours`);
    await weekReady(page);
    await noHorizontalScroll(page, `hours ${vp.label}`);
    if (vp.width === 390) {
      await expect(shown(page).locator('[data-testid=schedule-hours-row][data-id="1"]')).not.toContainText('6:00 PM');
      await expect(await openRowUnder(page, shown(page).locator('[data-testid=schedule-hours-row][data-id="1"]'))).toContainText('9:00 AM–6:00 PM');
    }
    await page.screenshot({ path: shot(`schedule-hours-${vp.label}`) });
    await page.goto(`${A}/schedule/settings`);
    await expect(shown(page).locator('[data-testid=schedule-settings-timezone]')).toBeVisible();
    await noHorizontalScroll(page, `settings ${vp.label}`);
    await page.screenshot({ path: shot(`schedule-settings-${vp.label}`) });
  }
});
