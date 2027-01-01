// What the e2e of Attendance share: the time clock without settings saved, clocking in from the clock screen, correcting a
// working day's clock-in and removing the people a spec made.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { pickDayTime } from './date-time-fields';
import { psql } from './psql';
import { toastSaying } from './toast-helpers';

/** One `insert` per row of the settings saved in the business. */
const SETTINGS_ROWS =
  "select format('insert into attendance_attendancesettings (id, slot, require_location, geofence_radius_m, workplace_lat, workplace_lng, auto_close_after_hours, updated_at) values (%L, %s, %L, %s, %L, %L, %s, %L)', id, slot, require_location, geofence_radius_m, workplace_lat, workplace_lng, auto_close_after_hours, updated_at) from attendance_attendancesettings";

/** Registers the hooks of a spec file that needs the time clock as a new business has it: with no settings saved when it
 *  starts. The ones found are put back after it. They may be another file's: when a test runs out of time, its file's
 *  `afterAll` may not finish, and what that file saved stays. */
export function noSettingsForTheFile(): void {
  let found: string[] = [];
  test.beforeAll(() => {
    found = psql(SETTINGS_ROWS).split('\n').filter(Boolean);
    psql('delete from attendance_attendancesettings');
  });
  test.afterAll(() => {
    psql(['delete from attendance_attendancesettings', ...found].join('; '));
  });
}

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

/** The time zone of the business `a`. */
function businessZone(): string {
  return psql("select timezone from base_hub where slug = 'a'") || 'Europe/Madrid';
}

/** The day `iso` falls on, on the clock of the business `a` (`YYYY-MM-DD`). */
export function businessDay(iso: string): string {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: businessZone(), year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

/** A working day nobody clocked out of, as of the instant `now` (SQL): when it was clocked in, 13 hours before or at the
 *  start of the month on the business's clock (`zone`) if that is later, and the day it counts for. Records opens on
 *  the current month, so on the morning of a 1st a day of 13 hours ago would be in the month before. */
export function forgottenDay(zone: string, now = 'now()'): { clockIn: string; workDate: string } {
  const monthStart = `date_trunc('month', ${now} at time zone '${zone}') at time zone '${zone}'`;
  const clockIn = `greatest(${now} - interval '13 hours', ${monthStart})`;
  return { clockIn, workDate: `(${clockIn} at time zone '${zone}')::date` };
}

/** A forgotten working day of the staff record `memberId`, already flagged for review as the worker's review leaves it
 *  (ATTENDANCE-F05): on a 1st it can be younger than the review hours, and it still reads «Needs review». */
export function seedForgottenDay(memberId: string): void {
  const day = forgottenDay(businessZone());
  psql(
    `insert into attendance_record (id, work_date, clock_in_at, status, source, note, created_at, updated_at, member_id) values (gen_random_uuid(), ${day.workDate}, ${day.clockIn}, 'needs_review', 'shared', '', now(), now(), '${memberId}')`,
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
