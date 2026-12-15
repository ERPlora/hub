// Schedules → Special days in Chrome (SCHEDULE-F04, F05, F06, F13; apps/schedule/WORKBOOK.md): two tabs of the page,
// Special days and Overrides, with a table each. The owner of hub `a` adds a closed special day, sees the same date
// refused (409 under the form), corrects it into an open day with hours, and deletes it after confirming; then, in the
// Overrides tab, adds an override, sees a second one over the same dates refused, and deletes it. «is it open?»
// answers from what the screen saved. Screenshots of both tabs in the three viewports. Each list filters behind its own funnel,
// named after the list, with its count. Everything it creates is named «E2E …», on dates of next year (picked in the
// calendar) or of 2099, and removed after the file.
import { expect, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { dayAsShown, pickDay, pickTime } from './date-time-fields';
import { cleanupExceptions, listReady, noHorizontalScroll, TAG, VIEWPORTS } from './schedule-helpers';
import { rowAction } from './service-helpers';
import { discardChanges } from './unsaved-back-helpers';

/** Next year: no real day of the business, and still within the calendar's reach of today. */
const YEAR = new Date().getFullYear() + 1;
const CHRISTMAS = `${YEAR}-12-25`;

test.beforeAll(cleanupExceptions);
test.afterAll(cleanupExceptions);

test('SCHEDULE-F04, F13, F06: a special day added, a taken date refused, corrected with hours, deleted', async ({ page, context }) => {
  const name = `${TAG} Christmas ${Date.now().toString(36)}`;
  await login(page, A, '/schedule/special-days');
  await listReady(page, 'schedule-special-days');
  const view = shown(page);
  // Its table alone: the overrides are the other tab of the page.
  await expect(view.locator('[data-testid=schedule-overrides-add]')).toHaveCount(0);
  await expect(view.locator('[data-testid=schedule-views-overrides]')).toBeVisible();

  // «+»: Date, Name; closed by default.
  await view.locator('[data-testid=schedule-special-days-add]').click();
  await pickDay(page, page.locator('[data-testid=schedule-special-day-form-date]'), CHRISTMAS);
  await page.locator('[data-testid=schedule-special-day-form-name] input').fill(name);
  await page.screenshot({ path: shot('schedule-special-day-new-1280') });
  await page.locator('[data-testid=schedule-special-day-form-submit]').click();
  const row = view.locator('[data-testid=schedule-special-days-row]', { hasText: name });
  await expect(row).toContainText(dayAsShown(CHRISTMAS));
  await expect(row).toContainText('Closed');

  // The same date again: refused under the date, once (409 schedule.special_day_exists).
  await view.locator('[data-testid=schedule-special-days-add]').click();
  await pickDay(page, page.locator('[data-testid=schedule-special-day-form-date]'), CHRISTMAS);
  await page.locator('[data-testid=schedule-special-day-form-name] input').fill(`${TAG} Again`);
  await page.locator('[data-testid=schedule-special-day-form-submit]').click();
  const date = page.locator('[data-testid=schedule-special-day-form-date]');
  await expect(date).toHaveClass(/ion-invalid/);
  await expect(date).toContainText('There is already a special day on that date.');
  await expect(page.locator('[data-testid=schedule-special-day-form-error]')).toHaveCount(0);
  await page.screenshot({ path: shot('schedule-special-day-409-1280') });
  // «Cancel» asks before losing the refused day (BASE-F05): the person discards it.
  await discardChanges(page, () => page.locator('[data-testid=schedule-special-day-form-cancel]').click());

  // Correct it: open 10:00–14:00 (SCHEDULE-F13).
  await row.getByText(name).click();
  await expect(page.locator('ion-modal[data-testid=schedule-special-day-form] ion-title')).toHaveText(`Edit · ${name}`);
  await page.locator('[data-testid=schedule-special-day-form-status]').click();
  await page.locator('ion-popover ion-radio', { hasText: 'Open (with hours)' }).click();
  await pickTime(page, page.locator('[data-testid=schedule-special-day-form-intervals-open-0]'), '10:00');
  await pickTime(page, page.locator('[data-testid=schedule-special-day-form-intervals-close-0]'), '14:00');
  await page.locator('[data-testid=schedule-special-day-form-submit]').click();
  await expect(row).toContainText('10:00 AM–2:00 PM');

  // «Is it open?» answers from what the screen saved (SCHEDULE-F10).
  const open = await api<{ is_open: boolean; source: string; reason: string }>(context, A, 'GET', `/schedule/is_open?when=${CHRISTMAS}T11:00`);
  expect([open.data.is_open, open.data.source, open.data.reason]).toEqual([true, 'special_day', name]);

  // Delete asks first.
  const id = psql(`select id from schedule_specialday where name = '${name}'`);
  await rowAction(page, 'schedule-special-days', id, 'delete');
  const confirm = page.locator('ion-modal[data-testid=schedule-special-day-delete]');
  await expect(confirm).toContainText(`“${name}” will be deleted. This cannot be undone.`);
  await page.locator('[data-testid=schedule-special-day-delete-submit]').click();
  await expect(confirm).toBeHidden();
  await expect(row).toHaveCount(0);
});

test('SCHEDULE-F05, F06: an override added, another over the same dates refused, deleted', async ({ page }) => {
  const reason = `${TAG} Summer ${Date.now().toString(36)}`;
  await login(page, A, '/schedule/special-days');
  const view = shown(page);
  await view.locator('[data-testid=schedule-views-overrides]').click();
  await expect(page).toHaveURL(/\/schedule\/special-days\?view=overrides$/);
  await listReady(page, 'schedule-overrides');
  await expect(view.locator('[data-testid=schedule-special-days-add]')).toHaveCount(0);

  await view.locator('[data-testid=schedule-overrides-add]').click();
  const from = page.locator('[data-testid=schedule-override-form-start_date]');
  const to = page.locator('[data-testid=schedule-override-form-end_date]');
  await pickDay(page, from, `${YEAR}-07-01`);
  await pickDay(page, to, `${YEAR}-08-31`);
  await page.locator('[data-testid=schedule-override-form-reason] input').fill(reason);
  await page.locator('[data-testid=schedule-override-form-submit]').click();
  const row = view.locator('[data-testid=schedule-overrides-row]', { hasText: reason });
  await expect(row).toContainText(dayAsShown(`${YEAR}-07-01`));
  await expect(row).toContainText(dayAsShown(`${YEAR}-08-31`));

  // Another one over those dates: refused under «From», once (409 schedule.override_overlaps).
  await view.locator('[data-testid=schedule-overrides-add]').click();
  await pickDay(page, from, `${YEAR}-08-15`);
  await pickDay(page, to, `${YEAR}-09-15`);
  await page.locator('[data-testid=schedule-override-form-reason] input').fill(`${TAG} More`);
  await page.locator('[data-testid=schedule-override-form-submit]').click();
  await expect(from).toHaveClass(/ion-invalid/);
  await expect(from).toContainText(`Those dates overlap the temporary change “${reason}”`);
  await expect(page.locator('[data-testid=schedule-override-form-error]')).toHaveCount(0);
  await page.screenshot({ path: shot('schedule-override-409-1280') });
  // «Cancel» asks before losing the refused dates (BASE-F05): the person discards them.
  await discardChanges(page, () => page.locator('[data-testid=schedule-override-form-cancel]').click());

  const id = psql(`select id from schedule_override where reason = '${reason}'`);
  await rowAction(page, 'schedule-overrides', id, 'delete');
  await page.locator('[data-testid=schedule-override-delete-submit]').click();
  await expect(page.locator('ion-modal[data-testid=schedule-override-delete]')).toBeHidden();
  await expect(row).toHaveCount(0);
});

test('Both tabs of Special days in the three viewports: no horizontal scroll', async ({ page }) => {
  await login(page, A, '/schedule/special-days');
  await saveSessionForTheSweep(page.context());
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const [query, list] of [['', 'schedule-special-days'], ['?view=overrides', 'schedule-overrides']] as const) {
      await page.goto(`${A}/schedule/special-days${query}`);
      await listReady(page, list);
      await noHorizontalScroll(page, `${list} ${vp.label}`);
      await page.screenshot({ path: shot(`${list}-${vp.label}`), fullPage: true });
    }
  }
});

// flow: none — the column filters sit behind the table's funnel.
test('Special days filter by Name behind their own funnel, with its count, the panel open at every width', async ({ page, context }) => {
  const stamp = Date.now().toString(36);
  const kept = `${TAG} Fil${stamp} One`;
  const other = `${TAG} Fil${stamp} Two`;
  await login(page, A, '/schedule/special-days');
  for (const [date, name] of [['2099-11-02', kept], ['2099-11-03', other]]) {
    const res = await api(context, A, 'POST', '/schedule/special_days', { date, name });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
  }
  const days = (name: string) => shown(page).locator('[data-testid=schedule-special-days-row]', { hasText: name });
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`${A}/schedule/special-days`);
    await listReady(page, 'schedule-special-days');
    await expect(days(other)).toBeVisible();
    // One list, one funnel, named after it.
    await expect(shown(page).getByRole('button', { name: /^(Special day filters|Filtros de días especiales)$/ })).toHaveCount(1);
    await expect(shown(page).getByRole('button', { name: /^(Override filters|Filtros de cambios temporales)$/ })).toHaveCount(0);
    const panel = shown(page).locator('[data-testid=schedule-special-days-filters-panel]');
    const toggle = shown(page).locator('[data-testid=schedule-special-days-filters-toggle]');
    await toggle.click();
    await expect(panel).toBeVisible();
    await panel.locator('[data-testid=schedule-special-days-filter-name] input').fill(kept);
    await panel.locator('[data-testid=schedule-special-days-filters-apply]').click();
    await expect(panel).toBeHidden();
    await expect(shown(page).locator('[data-testid=schedule-special-days-filters-count]')).toHaveText('1');
    await expect(shown(page).getByRole('button', { name: /^(Special day filters|Filtros de días especiales) \(1 (active|activo)\)$/ })).toHaveCount(1);
    await expect(days(kept)).toBeVisible();
    await expect(days(other)).toHaveCount(0);
    await toggle.click();
    await expect(panel).toBeVisible();
    await page.waitForTimeout(400);
    await page.screenshot({ path: shot(`FIX-DATATABLE-HUB-FILTERS-1-schedule-${vp.label}`) });
    await panel.locator('[data-testid=schedule-special-days-filters-clear]').click();
    await expect(shown(page).locator('[data-testid=schedule-special-days-filters-count]')).toHaveCount(0);
    await panel.locator('[data-testid=schedule-special-days-filters-close]').click();
    await expect(panel).toBeHidden();
  }
});
