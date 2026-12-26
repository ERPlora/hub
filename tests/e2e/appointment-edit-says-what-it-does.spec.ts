// flow: APPOINTMENT-F14, APPOINTMENT-F04 — «Edit repeating appointment» says what saving does before and after, from the
// same count: the dates it changes, the charged one and the one with its check open at the till, each by its name. An
// appointment opened to note something keeps its professional, even when only another one does the service today. A series
// changed to a longer service says in «Duration (min)» what its appointments will take.
// Everything the run creates is named «e2e Apt Edit <stamp>…» and deleted before and after.
import { expect, test } from '@playwright/test';

import { aMonday, bookACut, bookWeeklyCuts, cleanSalonAndCards, openForACut, openTheDay, REVIEW_SIZES } from './appointment-helpers';
import { agendaOn, openCheck, pay } from './appointment-till-helpers';
import { pick } from './combo-menus-helpers';
import { pickDay, pickTime } from './date-time-fields';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { capturedAtSizes, ownerPage, post, rowAction } from './service-helpers';
import { toastWithId } from './toast-helpers';

const TAG = `e2e Apt Edit ${stamp()}`;
const [FIRST, ...LATER] = [aMonday(), aMonday(1), aMonday(2), aMonday(3)];

function cleanUp(): void {
  cleanSales();
  cleanSalonAndCards(TAG);
}

test.beforeEach(cleanUp);
test.afterAll(() => {
  cleanUp();
  restoreDrawer();
});

test('the window and the notice of a series count the same, and name what is charged and what has its check open', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const { service, member } = await openForACut(context, TAG, FIRST!);
    for (const day of LATER) await openTheDay(context, TAG, day);
    const series = await bookWeeklyCuts(context, { tag: TAG, day: FIRST!, service, member, customer: 'Paula', count: 4 });
    const [charged, waiting] = psql(`select id from appointment_appointment where recurring_id = '${series}' order by start`).split('\n');
    const paid = await openCheck(context, charged!);
    await pay(context, paid.order, paid.lines);
    await openCheck(context, waiting!);

    await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
    await rowAction(page, 'appointment-series', series, 'edit');
    const form = page.locator('ion-modal[data-testid=series-form]');
    await pickDay(page, form.locator('[data-testid=series-form-from_date]'), FIRST!);
    await pickTime(page, form.locator('[data-testid=series-form-time]'), '12:00');
    const scope = form.locator('[data-testid=series-form-scope]');
    const said = 'it reaches 2 booked appointments; 1 already charged will not be touched; 1 with its check open at the till will not be touched.';
    await expect(scope).toContainText(said);
    await capturedAtSizes(page, 'APPOINTMENT-F14-what-it-reaches', REVIEW_SIZES, async () => {
      await scope.scrollIntoViewIfNeeded();
      await expect(scope).toContainText(said);
    });
    await form.locator('[data-testid=series-form-submit]').click();
    await expect(form).toBeHidden();
    const outcome = toastWithId(page, 'appointment-series-outcome');
    await expect(outcome).toContainText(
      '2 appointments moved · 1 left alone because it is already charged · 1 left alone because its check is open at the till',
    );
    await capturedAtSizes(page, 'APPOINTMENT-F14-what-it-did', REVIEW_SIZES, async () => {
      await expect(shown(page).locator('[data-testid=appointment-toolbar-view-series]')).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

test('a series changed to a longer service says the length its appointments are saved with', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { service, member } = await openForACut(context, TAG, FIRST!);
    const colour = await post<{ id: string; name: string }>(context, '/service/services', {
      name: `${TAG} Color`,
      price: 4500,
      duration_minutes: 90,
      tax_category_key: 'service.generic',
    });
    await post(context, '/service/assignments/assign', { service_id: colour.id, member_id: member.id, custom_duration: 105 }, 200);
    const series = await bookWeeklyCuts(context, { tag: TAG, day: FIRST!, service, member, customer: 'Paula', count: 1 });

    await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
    await rowAction(page, 'appointment-series', series, 'edit');
    const form = page.locator('ion-modal[data-testid=series-form]');
    const minutes = form.locator('[data-testid=series-form-minutes]').locator('input');
    await expect(minutes).toHaveValue('30');
    await pickDay(page, form.locator('[data-testid=series-form-from_date]'), FIRST!);
    await form.locator(`[data-testid=series-form-service-${service.id}] ion-button`).click();
    await pick(page, 'series-form-service-add', `${TAG} Color`, colour.name);
    await expect(minutes).toHaveValue('105');
    await capturedAtSizes(page, 'APPOINTMENT-F14-its-new-length', REVIEW_SIZES, async () => {
      await minutes.scrollIntoViewIfNeeded();
      await expect(minutes).toHaveValue('105');
    });
    await form.locator('[data-testid=series-form-submit]').click();
    await expect(form).toBeHidden();
    expect(psql(`select duration_minutes from appointment_appointment where recurring_id = '${series}' and status = 'confirmed'`)).toBe('105');
  } finally {
    await context.close();
  }
});

test('an appointment opened to note something keeps its professional, though only another one does the service now', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const salon = await openForACut(context, TAG, FIRST!);
    const booked = await bookACut(context, { tag: TAG, day: FIRST!, ...salon });
    const leo = await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG} Leo`, last_name: 'Ruiz' });
    await post(context, '/service/assignments/assign', { service_id: salon.service.id, member_id: leo.id }, 200);
    psql(`delete from service_assignment where member_id = '${salon.member.id}'`);

    await agendaOn(page, FIRST!);
    await rowAction(page, 'appointment-list', booked.id, 'edit');
    const form = page.locator('ion-modal[data-testid=appointment-form]');
    await expect(form.locator('[data-testid=appointment-form-total]')).toContainText('20.00');
    await expect(form.locator('[data-testid=appointment-slots-time]').first()).toBeVisible();
    await capturedAtSizes(page, 'APPOINTMENT-F04-keeps-its-professional', REVIEW_SIZES, async () => {
      await expect(form.locator('[data-testid=appointment-form-staff] input')).toHaveValue(salon.member.full_name);
      await expect(form.locator('[data-testid=appointment-form-staff-warning]')).toHaveCount(0);
    });
    await form.locator('[data-testid=appointment-form-notes-fold-toggle]').click();
    await form.locator('[data-testid=appointment-form-notes] textarea').fill('Bring photo');
    await form.locator('[data-testid=appointment-form-submit]').click();
    await expect(form).toBeHidden();
    expect(psql(`select staff_id || ' ' || notes from appointment_appointment where id = '${booked.id}'`)).toBe(`${salon.member.id} Bring photo`);
  } finally {
    await context.close();
  }
});
