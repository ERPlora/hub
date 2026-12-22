// flow: ATTENDANCE-F08
// «Correct working day» on an open day with only the day or only the time of the clock-out picked: «Save correction»
// sends nothing, says under the clock-out what is missing and the window stays open; the half completed or cleared
// takes the words away, and a clock-out emptied whole still saves the day open. In each of the three sizes.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { businessDay, removeTagged } from './attendance-helpers';
import { capture } from './captures';
import { clearPick, pickDay, pickTime } from './date-time-fields';
import { login, saveSessionForTheSweep } from './login';
import { THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { post, rowAction } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const TAG = 'E2EHalfOut';
const MISSING = 'Pick both the clock-out day and time, or clear them to leave the working day open.';
const turnedOn: string[] = [];
let day: { id: string; clock_in_at: string };

test.beforeAll(async ({ browser }) => {
  removeTagged(TAG);
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/attendance/records');
  await turnOnMissing(context, A, ['staff', 'attendance'], turnedOn);
  const member = await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG}${Date.now().toString(36)}`, last_name: 'Clock' });
  day = await post(context, '/attendance/clock_in', { member_id: member.id }, 200);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  removeTagged(TAG);
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/attendance/records');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('ATTENDANCE-F08: a clock-out with only its day or only its time is not saved as an empty one, and says what is missing', async ({ page }) => {
  await login(page, A, '/attendance/records');
  const dialog = page.locator('ion-modal[data-testid=attendance-correct]');
  const clockOut = dialog.locator('[data-testid=attendance-correct-clock_out]');
  const date = dialog.locator('[data-testid=attendance-correct-clock_out-date]');
  const time = dialog.locator('[data-testid=attendance-correct-clock_out-time]');
  const save = dialog.locator('[data-testid=attendance-correct-submit]');
  const corrections = () => psql(`select count(*) from attendance_correction where record_id = '${day.id}'`);
  const today = businessDay(day.clock_in_at);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    const before = corrections();
    await rowAction(page, 'attendance-records', day.id, 'correct');
    await expect(dialog).toHaveClass(/show-modal/);
    await dialog.locator('[data-testid=attendance-correct-reason] textarea').fill('Forgot to clock out');

    await pickDay(page, date, today);
    await save.click();
    await expect(clockOut).toContainText(MISSING);
    await expect(dialog).toBeVisible();
    await capture(page, `attendance-correct-half-${size.label}`);
    await pickTime(page, time, '23:45');
    await expect(clockOut).not.toContainText(MISSING);

    await clearPick(page, date, 'date');
    await save.click();
    await expect(clockOut).toContainText(MISSING);
    expect(corrections()).toBe(before);

    await clearPick(page, time, 'time');
    await expect(clockOut).not.toContainText(MISSING);
    await save.click();
    await expect(dialog).toBeHidden();
    await expect(toastSaying(page, 'Working day corrected.')).toBeVisible();
    expect(psql(`select clock_out_at is null from attendance_record where id = '${day.id}'`)).toBe('t');
  }
  await saveSessionForTheSweep(page.context());
});
