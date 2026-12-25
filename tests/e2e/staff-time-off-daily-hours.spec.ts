// Staff → Time Off (STAFF-F17, F18): a time off of several days with hours takes the same hours from each day, and says
// so wherever it is read — the form as soon as it has more than one day, the list with its days in From and To and the
// hours under the first, and its window —, at the three sizes. One of a single day keeps its hour beside the day.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { pickDay, pickTime } from './date-time-fields';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { A } from './stack';
import { pickMember, staffCleanUp } from './staff-helpers';

const TAG = 'E2Edaily';
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;
const HOURS = '11:00–14:00 cada día';

test.beforeAll(() => staffCleanUp(TAG));
test.afterAll(() => staffCleanUp(TAG));

test('several days with hours say the hours of each day in the form, the list and the window', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, SIZES[0], '/staff/time-off');
  try {
    const last = Date.now().toString(36);
    const name = `${TAG} ${last}`;
    const member = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: TAG, last_name: last });
    expect(member.status).toBe(201);
    const oneDay = await api<{ id: string }>(context, A, 'POST', '/staff/time_off', {
      member_id: member.data.id,
      leave_type: 'personal',
      start_date: '2027-12-20',
      end_date: '2027-12-20',
      is_full_day: false,
      start_time: '09:00',
      end_time: '13:00',
    });
    expect(oneDay.status).toBe(201);

    await shown(page).locator('[data-testid=staff-time-off-add]').click();
    const field = (key: string) => page.locator(`[data-testid=staff-time-off-form-${key}]`);
    await pickMember(page, 'staff-time-off-form-member_id', last, name);
    await pickDay(page, field('start_date'), '2027-12-28');
    await pickDay(page, field('end_date'), '2027-12-28');
    await field('is_full_day').click();
    const sameHours = page.locator('ion-modal[data-testid=staff-time-off-form]').getByText('Las mismas horas cada día');
    await expect(field('start_time')).toBeVisible();
    await expect(sameHours).toHaveCount(0);
    await pickDay(page, field('end_date'), '2027-12-30');
    await pickTime(page, field('start_time'), '11:00');
    await pickTime(page, field('end_time'), '14:00');
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await sameHours.scrollIntoViewIfNeeded();
      await expect(sameHours).toBeVisible();
      await capture(page, `staff-time-off-daily-form-${size.label}`);
    }
    await page.setViewportSize(SIZES[0]);
    await page.locator('[data-testid=staff-time-off-form-submit]').click();
    await expect(page.locator('ion-modal[data-testid=staff-time-off-form]')).toBeHidden();

    await shown(page).locator('[data-testid=staff-time-off-search] input').fill(last);
    const rows = shown(page).locator('[data-testid=staff-time-off-row]', { hasText: name });
    await expect(rows).toHaveCount(2);
    const several = rows.filter({ hasText: '30/12/2027' });
    await expect(several).toContainText('28/12/2027');
    await expect(several).toContainText(HOURS);
    await expect(several).not.toContainText('30/12/2027 14:00');
    const single = rows.filter({ hasText: '20/12/2027 9:00' });
    await expect(single).toContainText('20/12/2027 13:00');
    await expect(single).not.toContainText('cada día');
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await expect(rows).toHaveCount(2);
      // On a phone the days open under the row.
      if (size.width >= 820) {
        await expect(several).toContainText(HOURS);
        await expect(single).toContainText('20/12/2027 13:00');
      }
      expect(await horizontalOverflow(page)).toBe(0);
      await capture(page, `staff-time-off-daily-list-${size.label}`);
    }

    await rows.first().getByRole('button', { name: /^Mostrar campos ocultos/ }).click();
    await expect(shown(page).locator('[data-testid=staff-time-off-daily-hours]')).toHaveText(HOURS);
    expect(await horizontalOverflow(page)).toBe(0);
    await capture(page, 'staff-time-off-daily-row-375x667');

    // On the phone too, the request opens with its days and, apart, the hours of each.
    await rows.first().getByText(name).click();
    const fields = page.locator('[data-testid=staff-time-off-detail-fields]');
    await expect(fields.locator('[data-testid=staff-time-off-detail-field]').filter({ hasText: 'Cada día' })).toContainText('11:00–14:00');
    await expect(fields).toContainText('28/12/2027');
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await expect(fields).toBeVisible();
      await capture(page, `staff-time-off-daily-window-${size.label}`);
    }
  } finally {
    await context.close();
  }
});
