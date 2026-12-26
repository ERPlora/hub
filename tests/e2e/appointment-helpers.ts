// What the e2e that book a real appointment through the apps' own APIs share (WHATSAPP_INBOX-F21, FLOW-F28): the day it
// goes on, the salon it is booked in and how a spec takes away what it made.
import type { BrowserContext, Locator, Page } from '@playwright/test';

import { psql } from './psql';
import { cardDeletes } from './customer-helpers';
import { post } from './service-helpers';

/** The three sizes a screen of the agenda is looked at in: a desktop, a tablet and a low phone. */
export const REVIEW_SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;

/** A Monday five weeks ahead, and `weeks` more (inside the 90 days of advance and past any notice), as `YYYY-MM-DD`. */
export function aMonday(weeks = 0): string {
  const day = new Date();
  day.setUTCDate(day.getUTCDate() + 35 + 7 * weeks + ((8 - day.getUTCDay()) % 7));
  return day.toISOString().slice(0, 10);
}

/** A cut (`<tag> Corte`) that a professional (`<tag> Ana <lastName>`) performs, and `day` open from 09:00 to 18:00 unless
 *  `hours` says others, through each app's own API: what a booking needs. `salonCleanUp(tag)` takes it away. */
export async function openForACut(
  context: BrowserContext,
  tag: string,
  day: string,
  lastName = 'López',
  hours = { open_time: '09:00', close_time: '18:00' },
): Promise<{ service: { id: string; name: string }; member: { id: string; full_name: string } }> {
  const service = await post<{ id: string; name: string }>(context, '/service/services', {
    name: `${tag} Corte`,
    price: 2000,
    duration_minutes: 30,
    tax_category_key: 'service.generic',
  });
  const member = await post<{ id: string; full_name: string }>(context, '/staff/members', {
    first_name: `${tag} Ana`,
    last_name: lastName,
  });
  await post(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id }, 200);
  await openTheDay(context, tag, day, hours);
  return { service, member };
}

/** `day` open from 09:00 to 18:00 unless `hours` says others, as the special day `<tag> Abierto`. */
export async function openTheDay(context: BrowserContext, tag: string, day: string, hours = { open_time: '09:00', close_time: '18:00' }): Promise<void> {
  await post(context, '/schedule/special_days', { date: day, name: `${tag} Abierto`, is_closed: false, intervals: [hours] });
}

/** A customer named `<tag> <customer>` (Lucía by default) booked through the apps' own APIs for the cut of `openForACut`
 *  at `time` (10:00 by default) on `day`. `salonCleanUp(tag)` takes the appointment away, `cleanSalonAndCards` the card. */
export async function bookACut(
  context: BrowserContext,
  cut: { tag: string; day: string; service: { id: string }; member: { id: string }; customer?: string; time?: string },
): Promise<{ id: string }> {
  const customer = await post<{ id: string }>(context, '/customer/customers', {
    name: `${cut.tag} ${cut.customer ?? 'Lucía'}`,
    phone: `6${String(Date.now()).slice(-8)}`,
  });
  return bookFor(context, { customer, service: cut.service, member: cut.member }, `${cut.day}T${cut.time ?? '10:00'}`);
}

/** `who.customer` booked for `who.service` with `who.member` at `start` (`YYYY-MM-DDTHH:MM`), through Appointments' API. */
export function bookFor(
  context: BrowserContext,
  who: { customer: { id: string }; service: { id: string }; member: { id: string } },
  start: string,
): Promise<{ id: string }> {
  return post<{ id: string }>(context, '/appointment/appointments', {
    customer_id: who.customer.id,
    services: [{ service_id: who.service.id }],
    staff_id: who.member.id,
    start,
  });
}

/** `count` cuts of `<tag> <customer>`, one a week from `day` at 10:00, booked as a repeating appointment: its id. */
export async function bookWeeklyCuts(
  context: BrowserContext,
  cut: { tag: string; day: string; service: { id: string }; member: { id: string }; customer: string; count: number },
): Promise<string> {
  const customer = await post<{ id: string }>(context, '/customer/customers', {
    name: `${cut.tag} ${cut.customer}`,
    phone: `6${String(Date.now()).slice(-8)}`,
  });
  await post(context, '/appointment/recurring', {
    customer_id: customer.id,
    services: [{ service_id: cut.service.id }],
    staff_id: cut.member.id,
    frequency: 'weekly',
    start_date: cut.day,
    time: '10:00',
    max_occurrences: cut.count,
  });
  return psql(`select id from appointment_recurring where customer_id = '${customer.id}'`);
}

/** Drags with the mouse what `target` paints, from ten pixels under its top edge (a grip: from its middle), `by` so many
 *  pixels, and lets it go there. */
export async function dragWithMouse(page: Page, target: Locator, by: { x?: number; y?: number }): Promise<void> {
  const box = (await target.boundingBox())!;
  const from = { x: box.x + box.width / 2, y: box.y + Math.min(10, box.height / 2) };
  const to = { x: from.x + (by.x ?? 0), y: from.y + (by.y ?? 0) };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 5 });
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

/** The statements that delete the appointments of the customers a spec named with `tag` (with the checks «Charge» opened
 *  for them in Sales, still without a sale, and their series), and the blocked times and their repetitions, the open day,
 *  the services and the professionals it named the same way. Its customers stay the spec's: it knows what else it left on them. */
export function salonCleanUp(tag: string): string[] {
  return salonCleanUpWhere(`like '${tag}%'`);
}

/** The same statements for the rows whose name matches `matching` (`like 'E2E Apt%'`, `in ('Lucía Gómez', …)`). */
export function salonCleanUpWhere(matching: string): string[] {
  const customers = `select id from customer_customer where name ${matching}`;
  const appointments = `select id from appointment_appointment where customer_id in (${customers})`;
  const orders = `select id from sale_order where appointment_id in (${appointments})`;
  const series = `select id from appointment_recurring where customer_id in (${customers})`;
  const services = `select id from service_service where name ${matching}`;
  const members = `select id from staff_member where first_name ${matching}`;
  return [
    `delete from sale_orderline where order_id in (${orders})`,
    `delete from sale_order where id in (${orders})`,
    `delete from appointment_history where appointment_id in (${appointments})`,
    `delete from appointment_appointmentservice where appointment_id in (${appointments})`,
    `delete from appointment_appointment where id in (${appointments})`,
    `delete from appointment_recurringservice where recurring_id in (${series})`,
    `delete from appointment_recurring where id in (${series})`,
    `delete from appointment_blockedtime where title ${matching}`,
    `delete from appointment_blockedtimeseries where title ${matching}`,
    `delete from schedule_specialdayinterval where special_day_id in (select id from schedule_specialday where name ${matching})`,
    `delete from schedule_specialday where name ${matching}`,
    `delete from service_assignment where service_id in (${services}) or member_id in (${members})`,
    `delete from service_service where name ${matching}`,
    `delete from staff_member where first_name ${matching}`,
  ];
}

/** Deletes what a spec named with `tag` booked (`salonCleanUp`) and its customers' cards with what hangs from them. */
export function cleanSalonAndCards(tag: string): void {
  psql([...salonCleanUp(tag), ...cardDeletes(`select id from customer_customer where name like '${tag}%'`)].join('; '));
}
