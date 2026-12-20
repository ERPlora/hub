// flow: APPOINTMENT-F14 — a monthly series of six changed «from this appointment on» at its third date is split: the
// old part ends the day before, yet its «Ends» kept saying «After 6 appointments». It says that day now, and the new
// part the four appointments left, also after a reload.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanSalonAndCards, openForACut } from './appointment-helpers';
import { pickDay, pickTime } from './date-time-fields';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, post, rowAction } from './service-helpers';

const KEY = 'FIX-APPOINTMENT-SPLIT-SERIES-ENDS';
const TAG = 'E2E Sse';
const AGENDA = '/appointment/agenda';
const SIZE = { width: 1440, height: 900 };

/** The `day` of the month `months` after this one, as `YYYY-MM-DD`. */
function inMonths(months: number, day: number): string {
  const today = new Date();
  return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + months, day)).toISOString().slice(0, 10);
}

const START = inMonths(1, 4);
const THIRD = inMonths(3, 4);
const DAY_BEFORE_THIRD = inMonths(3, 3);

/** `day` as the Spanish screen writes a date («3 mar 2027»). */
const inSpanish = (day: string): string =>
  new Intl.DateTimeFormat('es-ES', { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));

let series = '';

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, AGENDA);
  try {
    const { service, member } = await openForACut(context, TAG, START);
    const customer = await post<{ id: string }>(context, '/customer/customers', {
      name: `${TAG} Lucía`,
      phone: `6${String(Date.now()).slice(-8)}`,
    });
    await post(context, '/appointment/recurring', {
      customer_id: customer.id,
      services: [{ service_id: service.id }],
      staff_id: member.id,
      frequency: 'monthly',
      start_date: START,
      time: '10:00',
      max_occurrences: 6,
    });
    series = psql(`select id from appointment_recurring where customer_id = '${customer.id}'`);
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

const endsOf = (page: Page, id: string) =>
  shown(page).locator(`[data-testid=appointment-series-row][data-id="${id}"] [data-column=ends]`);

test('APPOINTMENT-F14: a series changed from its third date says its old part ends the day before', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, SIZE, AGENDA);
  try {
    await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
    await expect(endsOf(page, series)).toHaveText('Tras 6 citas');

    await rowAction(page, 'appointment-series', series, 'edit');
    const form = page.locator('ion-modal[data-testid=series-form]');
    await pickDay(page, form.locator('[data-testid=series-form-from_date]'), THIRD);
    await pickTime(page, form.locator('[data-testid=series-form-time]'), '12:00');
    await form.locator('[data-testid=series-form-submit]').click();
    await expect(form).toBeHidden();

    await expect.poll(() => psql(`select count(*) from appointment_recurring where split_from_id = '${series}'`)).toBe('1');
    const split = psql(`select id from appointment_recurring where split_from_id = '${series}'`);
    expect(psql(`select end_date from appointment_recurring where id = '${series}'`)).toBe(DAY_BEFORE_THIRD);
    await expect(endsOf(page, series)).toHaveText(inSpanish(DAY_BEFORE_THIRD));
    await expect(endsOf(page, split)).toHaveText('Tras 4 citas');

    await page.reload();
    await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
    await expect(endsOf(page, series)).toHaveText(inSpanish(DAY_BEFORE_THIRD));
    await expect(endsOf(page, split)).toHaveText('Tras 4 citas');
    await capture(page, KEY);
  } finally {
    await context.close();
  }
});
