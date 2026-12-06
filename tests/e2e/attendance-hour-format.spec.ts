// The time clock writes an hour the same way in Records, in the «Correct» dialog and in the history of corrections, as
// the person's language writes it and as every other time of the Hub (hub#3048): «9:05 AM» in English in the three
// places, never «09:05» in the list next to «9:05 AM» in the dialog; «9:05» in Spanish. Seen at the three sizes.
// Everything the spec creates carries `E2EHour` and goes away afterwards.
// flow: ATTENDANCE-F07 ATTENDANCE-F08 ATTENDANCE-F09
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { pickDayTime, timeAsShown } from './date-time-fields';
import { A, api, capture, login, psql, shown, signedInSpanish } from './helpers';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';

type Day = { id: string; clock_in_at: string };

const TAG = 'E2EHour';
const RECORDS = `select id from attendance_record where member_id in (select id from staff_member where first_name like '${TAG}%')`;
const ENGLISH_TIME = /^\d{1,2}:\d\d\s[AP]M$/;
const SPANISH_TIME = /^\d{1,2}:\d\d$/;

/** `time` in a text as a whole: «9:05» is not found inside «09:05». */
const whole = (time: string): RegExp =>
  new RegExp(`(?<![0-9])${time.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s/g, '\\s')}`);

function cleanup(): void {
  psql(
    [
      `delete from attendance_correction where record_id in (${RECORDS})`,
      `delete from attendance_break where record_id in (${RECORDS})`,
      `delete from attendance_record where id in (${RECORDS})`,
      `delete from staff_member where first_name like '${TAG}%'`,
    ].join('; '),
  );
}

test.beforeEach(cleanup);
test.afterAll(cleanup);

/** A closed working day of a new person called `name`, clocked in and out by the manager. */
async function closedDay(context: BrowserContext, name: string): Promise<Day> {
  const member = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: name, last_name: 'Clock' });
  expect(member.status).toBe(201);
  const opened = await api<Day>(context, A, 'POST', '/attendance/clock_in', { member_id: member.data.id });
  expect(opened.status).toBe(200);
  expect((await api(context, A, 'POST', '/attendance/clock_out', { member_id: member.data.id })).status).toBe(200);
  return opened.data;
}

/** `iso` ten minutes earlier, on the business's clock, as a day and time field takes it (`2026-12-06T09:05`). */
function tenMinutesBefore(iso: string): string {
  // A hub with no zone of its own is on the deployment's, as the server reads it.
  const zone = psql("select timezone from base_hub where slug = 'a'") || 'Europe/Madrid';
  const options = { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
  return new Intl.DateTimeFormat('sv-SE', options).format(new Date(Date.parse(iso) - 10 * 60_000)).replace(' ', 'T');
}

/** The «Correct» dialog of `day`, opened from its row, and the clock-in and clock-out it shows. */
async function correctionOf(page: Page, day: Day, time: RegExp) {
  await rowAction(page, 'attendance-records', day.id, 'correct');
  const dialog = page.locator('ion-modal[data-testid=attendance-correct]');
  const clockIn = dialog.locator('[data-testid=attendance-correct-clock_in-time] input');
  const clockOut = dialog.locator('[data-testid=attendance-correct-clock_out-time] input');
  await expect(clockIn).toHaveValue(time);
  await expect(clockOut).toHaveValue(time);
  return { dialog, clockIn: await clockIn.inputValue(), clockOut: await clockOut.inputValue() };
}

for (const size of THREE_SIZES) {
  test(`Records, «Correct» and the history write each hour alike in English, at ${size.width}x${size.height}`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: A, viewport: size, locale: 'en-US' });
    const page = await context.newPage();
    try {
      await login(page, A, '/attendance/records');
      const name = `${TAG}${size.width}`;
      const day = await closedDay(context, name);
      await page.goto('/attendance/records');
      const row = shown(page).locator('[data-testid=attendance-records-row]', { hasText: name });
      await expect(row).toBeVisible();

      const { dialog, clockIn, clockOut } = await correctionOf(page, day, ENGLISH_TIME);
      await expect(row).toContainText(whole(clockIn));
      await expect(row).toContainText(whole(clockOut));
      await capture(page, `attendance-hour-correct-${size.width}x${size.height}`);

      const earlier = tenMinutesBefore(day.clock_in_at);
      await pickDayTime(page, dialog.locator('[data-testid=attendance-correct-clock_in]'), earlier);
      await dialog.locator('[data-testid=attendance-correct-reason] textarea').fill('Arrived earlier, forgot to clock in');
      await dialog.locator('[data-testid=attendance-correct-submit]').click();
      await expect(shown(page).locator('[data-testid=attendance-records-corrected]')).toContainText('Working day corrected.');
      await expect(row).toContainText(whole(timeAsShown(earlier.slice(11))));
      await capture(page, `attendance-hour-records-${size.width}x${size.height}`);

      await rowAction(page, 'attendance-records', day.id, 'history');
      const item = page.locator('ion-modal[data-testid=attendance-history] [data-testid=attendance-history-item]');
      await expect(item).toContainText(`Before: ${clockIn} → ${clockOut}`);
      await expect(item).toContainText(`After: ${timeAsShown(earlier.slice(11))}`);
      await capture(page, `attendance-hour-history-${size.width}x${size.height}`);
    } finally {
      await context.close();
    }
  });
}

test('Records and «Correct» write each hour alike in Spanish', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/attendance/records');
  try {
    const name = `${TAG}Es`;
    const day = await closedDay(context, name);
    await page.goto('/attendance/records');
    const row = shown(page).locator('[data-testid=attendance-records-row]', { hasText: name });
    await expect(row).toBeVisible();
    const { clockIn, clockOut } = await correctionOf(page, day, SPANISH_TIME);
    await expect(row).toContainText(whole(clockIn));
    await expect(row).toContainText(whole(clockOut));
    await capture(page, 'attendance-hour-correct-es-1440x900');
  } finally {
    await context.close();
  }
});
