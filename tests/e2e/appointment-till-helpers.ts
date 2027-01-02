// What the e2e that charge an appointment at the till share (APPOINTMENT-F17): the appointment booked, its row in the
// agenda, the till it opens and the lines charged there.
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { openForACut } from './appointment-helpers';
import { spanishMobile } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { api } from './hub-api';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, drawerOff, type SaleOut } from './sale-helpers';
import { ownerPage, post, rowAction } from './service-helpers';
import { A } from './stack';

export interface Booked {
  id: string;
  cut: string;
  colour: string;
  other: string;
}

/** A cut (€20.00) and a colour (€45.00) of `<tag> Marta` booked with Ana on `day`; Leo does the same cut at €80.00. */
async function bookTwoServices(context: BrowserContext, tag: string, day: string): Promise<Booked> {
  const { service, member } = await openForACut(context, tag, day);
  const colour = await post<{ id: string; name: string }>(context, '/service/services', {
    name: `${tag} Color`,
    price: 4500,
    duration_minutes: 60,
    tax_category_key: 'service.generic',
  });
  const leo = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: `${tag} Leo`, last_name: 'Ruiz' });
  await post(context, '/service/assignments/assign', { service_id: colour.id, member_id: member.id }, 200);
  await post(context, '/service/assignments/assign', { service_id: colour.id, member_id: leo.id }, 200);
  await post(context, '/service/assignments/assign', { service_id: service.id, member_id: leo.id, custom_price: 8000 }, 200);
  const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${tag} Marta`, phone: spanishMobile() });
  const booked = await post<{ id: string }>(context, '/appointment/appointments', {
    customer_id: customer.id,
    services: [{ service_id: service.id }, { service_id: colour.id }],
    staff_id: member.id,
    start: `${day}T10:00`,
  });
  return { id: booked.id, cut: service.id, colour: colour.id, other: leo.full_name };
}

/** `<tag> Marta`, and how to book her a cut with Ana on `day` at `start` (`10:00`): where the specs that charge one of her
 *  appointments at the till begin. */
export async function martaForACut(context: BrowserContext, tag: string, day: string) {
  const { service, member } = await openForACut(context, tag, day);
  const card = await post<{ id: string; name: string }>(context, '/customer/customers', { name: `${tag} Marta`, phone: spanishMobile() });
  const book = (start: string) =>
    post<{ id: string; number: string }>(context, '/appointment/appointments', {
      customer_id: card.id,
      services: [{ service_id: service.id }],
      staff_id: member.id,
      start: `${day}T${start}`,
    });
  return { card, book };
}

/** The agenda on `day`. */
export async function agendaOn(page: Page, day: string): Promise<void> {
  await page.goto(`${A}/appointment/agenda`);
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
}

export const chargeButton = (page: Page, id: string) => shown(page).locator(`[data-testid=appointment-list-row-${id}-charge]`);

/** «Charge» or «Go to the check» on its row: the till with `total` to pay. Returns the check. */
export async function opensTheTillWith(page: Page, appointmentId: string, total: RegExp): Promise<string> {
  await rowAction(page, 'appointment-list', appointmentId, 'charge');
  await page.waitForURL(/\/sale\/pos/);
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(total);
  return psql(`select order_id from appointment_appointment where id = '${appointmentId}'`);
}

/** Charges `lines` of the check by card, and lets Appointments hear of it. */
export async function pay(context: BrowserContext, orderId: string, lines: string[]): Promise<SaleOut> {
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const card = methods.data.rows.find((row) => row.type === 'card')?.id;
  const sale = await chargeByApi(context, { order_id: orderId, line_ids: lines, payments: [{ method_id: card }] });
  relayPass();
  return sale;
}

/** The sale the appointment is charged with, or `-`. */
export const saleOf = (appointmentId: string): string => psql(`select coalesce(sale_id::text, '-') from appointment_appointment where id = '${appointmentId}'`);

/** «Charge» on the appointment, by the API: the check it opens and its lines. */
export async function openCheck(context: BrowserContext, appointmentId: string): Promise<{ order: string; lines: string[] }> {
  const { order_id: order } = await post<{ order_id: string }>(context, '/appointment/appointments/charge', { id: appointmentId }, 200);
  return { order, lines: psql(`select id from sale_orderline where order_id = '${order}'`).split('\n') };
}

/** `then` as the owner on the agenda, the cash register off and an appointment of two services booked (`bookTwoServices`). */
export async function withTwoServicesBooked(
  browser: Browser,
  visit: { tag: string; day: string },
  then: (at: { context: BrowserContext; page: Page; booked: Booked }) => Promise<void>,
): Promise<void> {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    await then({ context, page, booked: await bookTwoServices(context, visit.tag, visit.day) });
  } finally {
    await context.close();
  }
}
