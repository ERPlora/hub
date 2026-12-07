// flow: APPOINTMENT-F17, APPOINTMENT-F01 — an appointment charged whole from its row ends on the till's document, which
// offers «Book next appointment»: the agenda then opens «New appointment» with the customer, the service and the
// professional already chosen, and only the day and the time are left to pick. With the offer turned off in
// Appointments' Settings the document offers nothing. Everything the run creates is named «e2e Apt Rebook <stamp>…» and
// deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { aMonday, openForACut, salonCleanUp } from './appointment-helpers';
import { cardDeletes, spanishMobile } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { chargeByCard } from './sale-charge-helpers';
import { cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { ownerPage, post, rowAction } from './service-helpers';

const TAG = `e2e Apt Rebook ${stamp()}`;
const DAY = aMonday();
/** The offer, in the document window (an Ionic modal, outside the page `shown` names). */
const offer = (page: Page): Locator => page.locator('[data-testid=sale-document-modal] [data-testid=sale-document-book-next]');

let who!: { customer: { id: string; name: string }; service: { id: string; name: string }; member: { id: string; full_name: string } };

function cleanUp(): void {
  cleanSales();
  psql([...salonCleanUp(TAG), ...cardDeletes(`select id from customer_customer where name like '${TAG}%'`)].join('; '));
}

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { service, member } = await openForACut(context, TAG, DAY);
    const customer = await post<{ id: string; name: string }>(context, '/customer/customers', {
      name: `${TAG} Marta`,
      phone: spanishMobile(),
    });
    who = { customer, service, member };
  } finally {
    await context.close();
  }
});
test.afterAll(() => {
  cleanUp();
  restoreDrawer();
});

/** One of the customer's appointments for the cut, at `time`, charged from its row on the agenda by card. */
async function chargedAppointment(context: BrowserContext, page: Page, time: string): Promise<void> {
  const booked = await post<{ id: string }>(context, '/appointment/appointments', {
    customer_id: who.customer.id,
    services: [{ service_id: who.service.id }],
    staff_id: who.member.id,
    start: `${DAY}T${time}`,
  });
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), DAY);
  await rowAction(page, 'appointment-list', booked.id, 'charge');
  await page.waitForURL(/\/sale\/pos/);
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const byCard = methods.data.rows.find((row) => row.type === 'card')?.id ?? '';
  await page.setViewportSize({ width: 1440, height: 900 });
  await chargeByCard(page, byCard, /20[.,]00/);
}

test('the document of an appointment charged whole offers the next appointment, booked with only the day and the time', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    await chargedAppointment(context, page, '10:00');
    const { customer, member, service } = who;

    await expect(offer(page)).toHaveText('Book next appointment');
    for (const size of THREE_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await expect(offer(page)).toBeVisible();
      await capture(page, `appointment-rebook-offer-${size.label}`);
    }

    await offer(page).click();
    await page.waitForURL(/\/appointment\/agenda/);
    const form = page.locator('ion-modal[data-testid=appointment-form]');
    await expect(form).toBeVisible();
    await expect(form.locator('ion-title')).toHaveText('New appointment');
    await expect(form.locator('[data-testid=appointment-form-customer]')).toContainText(customer.name);
    await expect(form).toContainText(member.full_name);
    await expect(form).toContainText(service.name);
    for (const size of THREE_SIZES) {
      await page.setViewportSize({ width: size.width, height: size.height });
      await capture(page, `appointment-rebook-panel-${size.label}`);
    }

    await pickDay(page, form.locator('[data-testid=appointment-form-day]'), DAY);
    await form.locator('[data-testid=appointment-slots-time]', { hasText: /^9:00\sAM$/ }).first().click();
    await form.locator('[data-testid=appointment-form-submit]').click();
    await expect(form).toBeHidden();
    const next = (): string =>
      psql(
        `select string_agg(to_char(start at time zone 'Europe/Madrid', 'YYYY-MM-DD HH24:MI') || ' ' || staff_id, ' | ' order by start)
        from appointment_appointment where customer_id = '${customer.id}'`,
      );
    expect(await next()).toBe(`${DAY} 09:00 ${member.id} | ${DAY} 10:00 ${member.id}`);
  } finally {
    await context.close();
  }
});

test('with the offer turned off in Appointments’ Settings, the document offers nothing', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const before = await api<{ offer_rebooking: boolean }>(context, A, 'GET', '/appointment/settings');
    expect(before.data.offer_rebooking).toBe(true);
    const off = await api(context, A, 'POST', '/appointment/settings', { offer_rebooking: false });
    expect(off.status).toBe(200);
    try {
      const read = page.waitForResponse((response) => response.url().includes('/api/appointment/settings'));
      await chargedAppointment(context, page, '12:00');
      await read;
      await expect(offer(page)).toHaveCount(0);
    } finally {
      const back = await api(context, A, 'POST', '/appointment/settings', { offer_rebooking: true });
      expect(back.status).toBe(200);
    }
  } finally {
    await context.close();
  }
});
