// The period, the day, the month and the view a list's screen shows are in its address, beside the table's search and
// filters (SALE-F28, STAFF-F21, TIP-F13, ATTENDANCE-F07, the day of Reservations and the agenda's day and «Week»): a
// pick is kept on a reload and from its link in another tab, and the starting value leaves the address clean. Sales in
// the three sizes. No list of the Hub may leave it out (base/frontend/list-state-in-address.test.ts); this is what the
// browser walks.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { pickSelect } from './tax-helpers';

const at = (page: Page, testid: string): Locator => shown(page).locator(`[data-testid=${testid}]`);

/** What a selector of Ionic has chosen: its popover and its segment keep it in `value`. */
const chosen = (selector: Locator): Promise<unknown> => selector.evaluate((element) => (element as HTMLElement & { value?: unknown }).value);

test('SALE-F28: the period of the sales comes back on a reload and from its link, in the three sizes', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  await saveSessionForTheSweep(context);
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${A}/sale/sales`);
    await expect(at(page, 'sales-range')).toBeVisible();
    await at(page, 'sales-range-week').click();
    await expect(page).toHaveURL(/\/sale\/sales\?period=week$/);

    await page.reload();
    await expect(at(page, 'sales-range')).toBeVisible();
    await expect.poll(() => chosen(at(page, 'sales-range'))).toBe('week');
    await capture(page, `LIST-PERIOD-ADDRESS-sales-${size.width}`);

    const shared = await context.newPage();
    await shared.goto(page.url());
    await expect.poll(() => chosen(at(shared, 'sales-range'))).toBe('week');
    await shared.close();

    await at(page, 'sales-range-today').click();
    await expect(page).toHaveURL(/\/sale\/sales$/);
  }
});

test('STAFF-F21: «Custom» comes back with its days on a reload', async ({ page }) => {
  await login(page, A, '/staff/commissions');
  // «Custom» starts from the days on screen: they are there once the period has answered.
  await expect(at(page, 'staff-commissions-days')).not.toBeEmpty();
  await at(page, 'staff-commissions-period-custom').click();
  await expect(page).toHaveURL(/period=custom/);
  await expect(page).toHaveURL(/date_from=\d{4}-\d{2}-\d{2}/);
  const from = at(page, 'staff-commissions-from').locator('input');
  await expect(from).not.toHaveValue('');
  const day = await from.inputValue();

  await page.reload();
  await expect.poll(() => chosen(at(page, 'staff-commissions-period'))).toBe('custom');
  await expect(at(page, 'staff-commissions-from').locator('input')).toHaveValue(day);
  await at(page, 'staff-commissions-period-today').click();
  await expect(page).toHaveURL(/\/staff\/commissions$/);
});

test('TIP-F13: the view and the period of the tips report come back on a reload', async ({ page }) => {
  await login(page, A, '/tip/report');
  await pickSelect(page, at(page, 'tip-report-by'), /^\s*(By shift|Por turno)\s*$/);
  await pickSelect(page, at(page, 'tip-report-period'), /^\s*(7 days|7 días)\s*$/);
  await expect(page).toHaveURL(/by=shift/);
  await expect(page).toHaveURL(/period=week/);

  await page.reload();
  await expect.poll(() => chosen(at(page, 'tip-report-by'))).toBe('shift');
  await expect.poll(() => chosen(at(page, 'tip-report-period'))).toBe('week');
});

test('ATTENDANCE-F07: the month of the working days comes back on a reload', async ({ page }) => {
  await login(page, A, '/attendance/records');
  const month = at(page, 'attendance-records-month');
  await expect(month).toBeVisible();
  const now = await chosen(month);
  await month.click();
  await page.locator('ion-popover.select-popover ion-radio').nth(2).click();
  await expect(page).toHaveURL(/month=\d{4}-\d{2}/);
  const picked = new URL(page.url()).searchParams.get('month');
  expect(picked).not.toBe(now);

  await page.reload();
  await expect.poll(() => chosen(at(page, 'attendance-records-month'))).toBe(picked);
});

test('the day of the reservations and the agenda’s day and week come back on a reload', async ({ page }) => {
  await login(page, A, '/reservation/reservations');
  const name = at(page, 'reservation-day-name');
  await expect(name).toBeVisible();
  const today = await name.innerText();
  await at(page, 'reservation-day-next').click();
  await expect(page).toHaveURL(/\/reservation\/reservations\?date=\d{4}-\d{2}-\d{2}$/);
  await expect(name).not.toHaveText(today);
  const tomorrow = await name.innerText();
  await page.reload();
  await expect(at(page, 'reservation-day-name')).toHaveText(tomorrow);

  await page.goto(`${A}/appointment/agenda`);
  await expect(at(page, 'appointment-toolbar')).toBeVisible();
  await at(page, 'appointment-toolbar-next').click();
  await at(page, 'appointment-toolbar-span-week').click();
  await expect(page).toHaveURL(/date=\d{4}-\d{2}-\d{2}/);
  await expect(page).toHaveURL(/span=week/);
  const date = new URL(page.url()).searchParams.get('date');
  await page.reload();
  await expect.poll(() => chosen(at(page, 'appointment-toolbar-span'))).toBe('week');
  expect(new URL(page.url()).searchParams.get('date')).toBe(date);
});
