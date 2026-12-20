// Schedules → Hours in Chrome (SCHEDULE-F02, hub#3911): «Edit hours» moved to another day with its «Day» selector takes
// the address with it, in the same history entry. «Copy link» copies the day on view, its link opens that day in a new
// tab, Back closes the window onto the list, and with Monday and Friday on the same hours the «×» closes it without
// asking. The week the hub had before the file is put back after it.
// flow: SCHEDULE-F02
import { expect, type Page, test } from '@playwright/test';

import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { allowsTheClipboard, copiesItsLink, entries, modal, newTab } from './record-address-helpers';
import { DEFAULT_WEEK, restoreWeek, snapshotWeek, weekReady } from './schedule-helpers';
import { A } from './stack';
import { choose } from './task-helpers';
import { noQuestion } from './unsaved-back-helpers';

let before: string[] = [];

test.beforeAll(() => {
  before = snapshotWeek();
  psql(DEFAULT_WEEK);
});
test.afterAll(() => {
  restoreWeek(before);
});

allowsTheClipboard();

const window = modal('schedule-day-form');
const title = (tab: Page) => window(tab).locator('ion-title');
const opened = (tab: Page) => new URL(tab.url()).searchParams.get('open');

/** Monday's «Edit hours», moved to Friday with «Day». */
async function mondayMovedToFriday(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=schedule-hours-row-0-edit]').click();
  await expect(title(page)).toHaveText('Edit hours — Monday');
  expect(opened(page)).toBe('0');
  await choose(page, window(page).locator('[data-testid=schedule-day-form-weekday]'), 'Friday');
  await expect(title(page)).toHaveText('Edit hours — Friday');
  await expect.poll(() => opened(page)).toBe('4');
}

test('SCHEDULE-F02: another day in «Day» takes the address with it: its link opens that day, and Back closes onto the list', async ({ page, context }) => {
  await login(page, A, '/schedule/hours');
  await saveSessionForTheSweep(context);
  await weekReady(page);
  const onTheList = await entries(page);

  await mondayMovedToFriday(page);
  expect(await entries(page)).toBe(onTheList + 1);

  await copiesItsLink(page, 'schedule-day-form-copy-link');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const tab = await newTab(context, link, page.viewportSize()!);
  await expect(title(tab)).toHaveText('Edit hours — Friday');
  await tab.close();

  await page.goBack();
  await expect(window(page)).toBeHidden();
  expect(opened(page)).toBeNull();
});

test('SCHEDULE-F02: moved to a day with the same hours, the «×» closes it without asking', async ({ page }) => {
  await login(page, A, '/schedule/hours');
  await weekReady(page);
  await mondayMovedToFriday(page);
  await window(page).locator('[data-testid=schedule-day-form-close]').click();
  await expect(window(page)).toBeHidden();
  await noQuestion(page);
  expect(opened(page)).toBeNull();
});
