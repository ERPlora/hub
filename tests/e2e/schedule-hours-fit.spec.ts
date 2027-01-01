// The day window of Schedules → Hours in English on a phone: «12:00 PM» fits whole in the «Opens» and «Closes» of each
// interval, side by side or, where they have no room, one under the other. The walk of the screens
// (screens-text-fits.spec.ts) opens the windows of a «+», and this one opens from its row.
// flow: SCHEDULE-F02
import { expect, test } from '@playwright/test';

import { login } from './login';
import { modal } from './record-address-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { DEFAULT_WEEK, restoreWeek, snapshotWeek, weekReady } from './schedule-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';

let before: string[] = [];

test.beforeAll(() => {
  before = snapshotWeek();
  psql(DEFAULT_WEEK);
});
test.afterAll(() => {
  restoreWeek(before);
});

for (const width of [375, 320]) {
  test(`SCHEDULE-F02: the hours of a day read whole at ${width}`, async ({ page }) => {
    await login(page, A, '/schedule/hours');
    await weekReady(page);
    await page.setViewportSize({ width, height: 667 });
    expect(await inRoboto(page)).toBe(true);
    await shown(page).locator('[data-testid=schedule-hours-row-0-edit]').click();
    const window = modal('schedule-day-form')(page);
    await expect(window.locator('[data-testid=schedule-day-form-intervals-open-0]')).toBeVisible();
    await untilStill(page);
    expect(await cutTexts(page, '', 'ion-modal[data-testid=schedule-day-form]')).toEqual([]);
  });
}
