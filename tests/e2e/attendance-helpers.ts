// What the e2e of Attendance share: clocking in from the clock screen, correcting a working day's clock-in and removing
// the people a spec made.
import { expect, type Locator, type Page } from '@playwright/test';

import { pickDayTime } from './date-time-fields';
import { psql } from './psql';
import { toastSaying } from './toast-helpers';

/** Removes the working days, with their breaks and corrections, and the staff records of the people whose first name
 *  starts with `tag`. */
export function removeTagged(tag: string): void {
  const records = `select id from attendance_record where member_id in (select id from staff_member where first_name like '${tag}%')`;
  psql(
    [
      `delete from attendance_correction where record_id in (${records})`,
      `delete from attendance_break where record_id in (${records})`,
      `delete from attendance_record where id in (${records})`,
      `delete from staff_member where first_name like '${tag}%'`,
    ].join('; '),
  );
}

/** «Clock in» on the clock screen `view`: it says when, the status says since when and the day's timer runs. */
export async function clockIn(view: Locator): Promise<void> {
  await view.locator('[data-testid=attendance-clock-in]').click();
  await expect(view.locator('[data-testid=attendance-clock-message]')).toContainText('Clocked in at');
  await expect(view.locator('[data-testid=attendance-clock-status]')).toContainText('Clocked in since');
  await expect(view.locator('[data-testid=attendance-clock-timer]')).toBeVisible();
}

/** «Correct working day», open as `dialog`: the clock-in moved to `at` (`YYYY-MM-DDTHH:MM`, the business's clock), with
 *  the reason of a forgotten clock-in, and saved; the toast says the day is corrected. */
export async function correctClockIn(page: Page, dialog: Locator, at: string): Promise<void> {
  await pickDayTime(page, dialog.locator('[data-testid=attendance-correct-clock_in]'), at);
  await dialog.locator('[data-testid=attendance-correct-reason] textarea').fill('Arrived earlier, forgot to clock in');
  await dialog.locator('[data-testid=attendance-correct-submit]').click();
  await expect(toastSaying(page, 'Working day corrected.')).toBeVisible();
}
