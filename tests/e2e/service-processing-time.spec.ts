// flow: SERVICE-F37, APPOINTMENT-F30 — «Processing time (min)» and «Finishing time (min)» typed in «Editing service» at
// the three sizes; then, with a colour booked at 10:00 (15 applying, 30 processing, 15 finishing) and overlaps off,
// «New appointment» offers its professional at 10:15 for a cut, inside the colour's processing time, and not at 10:30,
// when she is back for the finishing; the cut is booked without being asked about an overlap. With overlaps allowed,
// as the settings come, the busy times show too and ask before booking. The captures are taken at the three sizes of
// the visual review. Everything is named
// «E2E Expo …» and removed before and after, and the settings of Appointments are put back as they were.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { aMonday, appointmentSettings, cleanSalonAndCards, openForACut, putBackAppointmentSettings } from './appointment-helpers';
import { pickCustomer } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, pick, post, VIEWPORTS } from './service-helpers';

const TAG = 'E2E Expo';
const DAY = aMonday(4);

interface Named {
  id: string;
  name: string;
}

interface Salon {
  colour: Named;
  cut: Named;
  member: { id: string; full_name: string };
  lucia: Named;
  marta: Named;
}

let salon!: Salon;
/** The sizes of the visual review; the browser test's own desktop and phone are shorter. */
const REVIEW_SIZES: Record<string, { width: number; height: number }> = {
  desktop: { width: 1440, height: 900 },
  tablet: VIEWPORTS.tablet,
  phone: { width: 375, height: 667 },
};
/** The business's own settings of Appointments, kept before the spec turns overlaps off and put back after. */
let savedSettings: Record<string, unknown> | null = null;

const customer = (context: BrowserContext, name: string): Promise<Named> =>
  post<Named>(context, '/customer/customers', { name: `${TAG} ${name}`, phone: `6${String(Date.now()).slice(-8)}` });

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/service/services');
  try {
    savedSettings = await appointmentSettings(context);
    const { service: cut, member } = await openForACut(context, TAG, DAY);
    const colour = await post<Named>(context, '/service/services', {
      name: `${TAG} Tinte`,
      price: 4500,
      duration_minutes: 60,
      tax_category_key: 'service.generic',
    });
    await post(context, '/service/assignments/assign', { service_id: colour.id, member_id: member.id }, 200);
    salon = { colour, cut, member, lucia: await customer(context, 'Lucía'), marta: await customer(context, 'Marta') };
    await saveSessionForTheSweep(context);
  } finally {
    await context.close();
  }
});

test.afterAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  await putBackAppointmentSettings(browser, savedSettings);
});

const phases = (): string =>
  psql(`select processing_minutes || ' ' || finishing_minutes from service_service where id = '${salon.colour.id}'`);

for (const [size, viewport] of Object.entries(VIEWPORTS)) {
  test(`SERVICE-F37 at ${size}: the colour's processing and finishing time, typed in its form`, async ({ browser }) => {
    psql(`update service_service set processing_minutes = 0, finishing_minutes = 0 where id = '${salon.colour.id}'`);
    const { context, page } = await ownerPage(browser, '/service/services', viewport);
    try {
      const row = shown(page).locator('[data-testid=service-services-row]', { hasText: salon.colour.name });
      await row.getByText(salon.colour.name).first().click();
      const form = page.locator('ion-modal[data-testid=service-form]');
      await expect(form.locator('ion-title')).toHaveText(`Editing service — ${salon.colour.name}`);
      await expect(page.locator('[data-testid=service-form-finishing]')).toHaveCount(0);
      await page.locator('[data-testid=service-form-processing] input').fill('30');
      await page.locator('[data-testid=service-form-finishing] input').fill('15');
      await page.locator('[data-testid=service-form-finishing]').scrollIntoViewIfNeeded();
      await capture(page, `SERVICE-F37-form-${size}`);
      await page.locator('[data-testid=service-form-submit]').click();
      await expect(form).toBeHidden();
      await expect.poll(phases).toBe('30 15');
    } finally {
      await context.close();
    }
  });
}

const freeTime = (form: Locator, said: RegExp): Locator =>
  form.locator('[data-testid=appointment-slots-time]', { hasText: said });

/** «New appointment» for Marta's cut with the colour's professional on `DAY`. */
async function aCutForMarta(page: Page): Promise<Locator> {
  await shown(page).locator('[data-testid=appointment-list-add]').click();
  const form = page.locator('ion-modal[data-testid=appointment-form]');
  await expect(form).toBeVisible();
  await pickCustomer(page, form, salon.marta);
  await pick(page, 'appointment-form-service-add', 'Expo Corte', salon.cut.name);
  await pick(page, 'appointment-form-staff', 'Expo Ana', salon.member.full_name);
  await pickDay(page, form.locator('[data-testid=appointment-form-day]'), DAY);
  return form;
}

for (const [size, viewport] of Object.entries(VIEWPORTS)) {
  test(`APPOINTMENT-F30 at ${size}: the professional is offered for a cut while the colour processes`, async ({ browser }) => {
    psql(`update service_service set processing_minutes = 30, finishing_minutes = 15 where id = '${salon.colour.id}'`);
    const booked = `select id from appointment_appointment where staff_id = '${salon.member.id}'`;
    psql([
      `delete from appointment_history where appointment_id in (${booked})`,
      `delete from appointment_appointmentservice where appointment_id in (${booked})`,
      `delete from appointment_appointment where id in (${booked})`,
    ].join('; '));
    const { context, page } = await ownerPage(browser, '/appointment/agenda', viewport);
    try {
      await post(context, '/appointment/settings', { allow_overlapping: false, slot_interval: 15 }, 200);
      await post(context, '/appointment/appointments', {
        customer_id: salon.lucia.id,
        services: [{ service_id: salon.colour.id }],
        staff_id: salon.member.id,
        start: `${DAY}T10:00`,
      });
      const form = await aCutForMarta(page);
      await expect(freeTime(form, /^10:15\sAM$/)).toBeVisible();
      await expect(freeTime(form, /^10:30\sAM$/)).toHaveCount(0);
      await expect(freeTime(form, /^11:00\sAM$/)).toBeVisible();
      await freeTime(form, /^10:15\sAM$/).click();
      await page.setViewportSize(REVIEW_SIZES[size]);
      await freeTime(form, /^11:00\sAM$/).scrollIntoViewIfNeeded();
      await capture(page, `APPOINTMENT-F30-panel-${size}`);
      await form.locator('[data-testid=appointment-form-submit]').click();
      await expect(form).toBeHidden();
      const marta = (): string =>
        psql(
          `select to_char(start at time zone 'Europe/Madrid', 'HH24:MI') from appointment_appointment where customer_id = '${salon.marta.id}'`,
        );
      await expect.poll(marta).toBe('10:15');
      // With overlaps allowed, as the settings come, a time the professional is busy at shows too and asks first.
      await post(context, '/appointment/settings', { allow_overlapping: true }, 200);
      const again = await aCutForMarta(page);
      await expect(freeTime(again, /^10:15\sAM$/)).toBeVisible();
      for (const busy of [/^10:00\sAM$/, /^10:30\sAM$/]) {
        await freeTime(again, busy).click();
        await again.locator('[data-testid=appointment-form-submit]').click();
        const warning = page.locator('[data-testid=appointment-overlap]');
        await expect(warning).toBeVisible();
        await expect(warning).toContainText('Book anyway');
        await warning.locator('[data-testid=appointment-overlap-cancel]').click();
        await expect(warning).toBeHidden();
      }
    } finally {
      await context.close();
    }
  });
}
