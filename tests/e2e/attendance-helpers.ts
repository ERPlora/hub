// What the e2e of Attendance share: clocking in from the clock screen and removing the people a spec made.
import { expect, type Locator } from '@playwright/test';

import { psql } from './helpers';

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
