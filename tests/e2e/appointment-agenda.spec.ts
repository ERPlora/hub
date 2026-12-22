// Appointments → Agenda in Chrome (WORKBOOK APPOINTMENT-F01 to F05, F12, F17, F20, F27), with the real
// Customers, Services, Staff, Schedules and Sales apps: a customer card of Customers, a service of
// Services that a professional of Staff performs, a day Schedules opens. The owner books from «Add
// appointment» with a free time; with overlaps off, the same time is refused (server and screen); «By
// professional» paints the block, a drag moves it one hour and its bottom grip stretches it; the week board shows it; cancelling asks
// first; «Charge» opens the check in the till; the series and the customer's «Visit history» show what was
// booked. Each screen is captured in three viewports. CUSTOMER-F25: a customer who is not there yet is
// created from the same «Customer» search of «New appointment», without leaving the agenda, and what was
// chosen stays. Everything is named «E2E Apt …» and removed before and after; the settings of Citas are
// read first and put back by API at the end.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { aMonday, salonCleanUp } from './appointment-helpers';
import { cardDeletes, pickCustomer } from './customer-helpers';
import { dayAsShown, pickDay, pickTime } from './date-time-fields';
import { expectTextClearOfLabel } from './field-labels';
import { capturedAtSizes, ownerPage, pick, post, REVIEW_SIZES, rowAction, VIEWPORTS } from './service-helpers';
import { toastWithId } from './toast-helpers';
import { discardChanges } from './unsaved-back-helpers';

const TAG = 'E2E Apt';
const RUN = Date.now().toString(36);
const named = (label: string): string => `${TAG} ${label} ${RUN}`;
const DAY = aMonday();
/** The Tuesday after: a day of its own for the test that does not use the Monday's cast. */
const NEXT_DAY = new Date(Date.parse(`${DAY}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

function cleanUp(): void {
  psql([...salonCleanUp(TAG), ...cardDeletes(`select id from customer_customer where name like '${TAG}%'`)].join('; '));
}

/** The business's own settings of Citas, kept before the spec turns overlaps off and put back after. */
let savedSettings: Record<string, unknown> | null = null;

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    const current = await api<Record<string, unknown>>(context, A, 'GET', '/appointment/settings');
    expect(current.status).toBe(200);
    // The zone is the business's, not a setting of Citas.
    savedSettings = Object.fromEntries(Object.entries(current.data).filter(([key]) => key !== 'timezone'));
  } finally {
    await context.close();
  }
});

test.afterAll(async ({ browser }) => {
  cleanUp();
  if (!savedSettings) return;
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    await post(context, '/appointment/settings', savedSettings, 200);
  } finally {
    await context.close();
  }
});

interface Offer {
  service: { id: string; name: string };
  member: { id: string; full_name: string };
}

interface Cast extends Offer {
  customer: { id: string; name: string };
}

/** A fresh mobile number (+34 6…), not on any other card. */
const aPhone = (): string => `6${String(Date.now()).slice(-8)}`;

/** The cast through each app's own API: a card, a service a professional performs, and an open day. */
async function cast(context: BrowserContext): Promise<Cast> {
  const customer = await post<{ id: string; name: string }>(context, '/customer/customers', { name: named('Lucía'), phone: aPhone() });
  return { customer, ...(await offer(context, DAY)) };
}

/** A service that a professional performs, and `day` open from 09:00 to 18:00, through each app's API.
 *  Each test names its own (`service`, `member`): the pickers choose by name. */
async function offer(context: BrowserContext, day: string, service = 'Haircut', member = 'Ana'): Promise<Offer> {
  const created = await post<{ id: string; name: string }>(context, '/service/services', {
    name: named(service),
    price: 2000,
    duration_minutes: 30,
    tax_category_key: 'service.generic',
  });
  const professional = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: named(member), last_name: 'Stylist' });
  await post(context, '/service/assignments/assign', { service_id: created.id, member_id: professional.id }, 200);
  await post(context, '/schedule/special_days', {
    date: day,
    name: named('Open'),
    is_closed: false,
    intervals: [{ open_time: '09:00', close_time: '18:00' }],
  });
  return { service: created, member: professional };
}

async function goToDay(page: Page, day = DAY): Promise<void> {
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
  await expect(shown(page).locator('[data-testid=appointment-toolbar-date]')).not.toBeEmpty();
}

async function fillBooking(page: Page, who: Cast): Promise<void> {
  await pickCustomer(page, page.locator('ion-modal[data-testid=appointment-form]'), who.customer);
  await chooseServiceStaffAndDay(page, who, DAY);
}

/** «Services», «Professional» and «Day» of the open «New appointment». */
async function chooseServiceStaffAndDay(page: Page, what: Offer, day: string): Promise<void> {
  await pick(page, 'appointment-form-service-add', what.service.name.split(' ')[2], what.service.name);
  await pick(page, 'appointment-form-staff', what.member.full_name.split(' ')[2], what.member.full_name);
  await pickDay(page, page.locator('ion-modal[data-testid=appointment-form] [data-testid=appointment-form-day]'), day);
}

test('Agenda: book with a free time, an overlap refused, the grid and the week, drag, stretch, cancel, charge, series and the card @smoke', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  let who!: Cast;
  try {
    who = await cast(context);
    await goToDay(page);
    const view = shown(page);
    await view.locator('[data-testid=appointment-list-empty], [data-testid=appointment-list-row]').first().waitFor({ state: 'visible' });

    // «Add appointment»: the customer from Customers, the service from Services, its professional, a free time.
    await view.locator('[data-testid=appointment-list-add]').click();
    await fillBooking(page, who);
    const free = page.locator('[data-testid=appointment-slots-time]', { hasText: /^10:00\s?AM$/ });
    await expect(free).toBeVisible();
    await page.screenshot({ path: shot('appointment-new') });
    await free.click();
    await page.locator('[data-testid=appointment-form-submit]').click();
    const row = view.locator('[data-testid=appointment-list-row]', { hasText: who.customer.name });
    await expect(row).toContainText('Confirmed');
    await expect(row).toContainText(who.member.full_name);
    const appointment = JSON.parse(
      psql(`select row_to_json(a) from appointment_appointment a where customer_id = '${who.customer.id}'`),
    ) as { id: string; number: string };
    await page.screenshot({ path: shot('appointment-list-desktop') });

    // With overlaps off, the same time of the same professional is refused: by the server and on screen.
    await post(context, '/appointment/settings', { allow_overlapping: false }, 200);
    const clash = await api<{ error: { code: string } }>(context, A, 'POST', '/appointment/appointments', {
      customer_id: who.customer.id,
      services: [{ service_id: who.service.id }],
      staff_id: who.member.id,
      start: `${DAY}T10:15`,
    });
    expect([clash.status, clash.data.error.code]).toEqual([409, 'appointment.slot_taken']);
    await view.locator('[data-testid=appointment-list-add]').click();
    await fillBooking(page, who);
    await pickTime(page, page.locator('ion-modal[data-testid=appointment-form] [data-testid=appointment-form-time]'), '10:15');
    await page.locator('[data-testid=appointment-form-submit]').click();
    await expect(page.locator('[data-testid=appointment-form-error]')).toContainText('already has an appointment at that time');
    await page.screenshot({ path: shot('appointment-overlap-refused') });
    // «Cancel» asks before losing the refused booking (BASE-F05): the person discards it.
    await discardChanges(page, () => page.locator('[data-testid=appointment-form-cancel]').click());

    // «By professional»: the professional's column with the block; a drag down moves it one hour.
    await view.locator('[data-testid=appointment-toolbar-view-staff]').click();
    await expect(view.locator('[data-testid=appointment-toolbar-view-staff]')).toHaveClass(/segment-button-checked/);
    const lane = view.locator(`[data-testid=appointment-grid-lane][data-lane="${who.member.id}"]`);
    const block = lane.locator(`[data-testid=appointment-grid-appointment][data-id="${appointment.id}"]`);
    await expect(block).toContainText(who.customer.name);
    await page.screenshot({ path: shot('appointment-grid-desktop'), animations: 'disabled' });
    const box = (await block.boundingBox())!;
    const hour = (await view.locator('[data-testid=appointment-grid-hour]').first().boundingBox())!.height;
    await page.mouse.move(box.x + box.width / 2, box.y + 10);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + 10 + hour / 2, { steps: 5 });
    await page.mouse.move(box.x + box.width / 2, box.y + 10 + hour, { steps: 5 });
    await page.mouse.up();
    await expect
      .poll(() => psql(`select to_char(start at time zone 'Europe/Madrid', 'HH24:MI') from appointment_appointment where id = '${appointment.id}'`))
      .toBe('11:00');
    await expect(toastWithId(page, 'appointment-agenda-outcome')).toContainText('Appointment moved.');

    // The grip on the block's bottom edge stretches it half an hour: only the length is sent, the start stays.
    // The live list paints the block at its new time first, so the grip stretches the row as it now is.
    await expect(block).toHaveAttribute('title', /^11:00\s?AM/);
    const grip = block.locator('[data-testid=appointment-grid-resize]');
    const gripBox = (await grip.boundingBox())!;
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2 + hour / 4, { steps: 5 });
    await page.mouse.move(gripBox.x + gripBox.width / 2, gripBox.y + gripBox.height / 2 + hour / 2, { steps: 5 });
    await page.mouse.up();
    await expect
      .poll(() => psql(`select duration_minutes from appointment_appointment where id = '${appointment.id}'`))
      .toBe('60');
    expect(
      psql(`select to_char(start at time zone 'Europe/Madrid', 'HH24:MI') from appointment_appointment where id = '${appointment.id}'`),
    ).toBe('11:00');
    await expect(toastWithId(page, 'appointment-agenda-outcome')).toContainText('Duration changed.');

    // «Week»: the week board, the appointment on its day.
    await view.locator('[data-testid=appointment-toolbar-span-week]').click();
    await expect(view.locator('[data-testid=appointment-toolbar-span-week]')).toHaveClass(/segment-button-checked/);
    const cell = view.locator(`[data-testid=appointment-week-cell][data-lane="${who.member.id}"][data-day="${DAY}"]`);
    await expect(cell).toContainText(who.customer.name);
    await expect(cell).toContainText(/11:00\s?AM/);
    // The segment's indicator slides to «Week»: the shot finishes that transition first.
    await page.screenshot({ path: shot('appointment-week-desktop'), animations: 'disabled' });
    await view.locator('[data-testid=appointment-toolbar-span-day]').click();
    await view.locator('[data-testid=appointment-toolbar-view-list]').click();

    // «Charge»: a second appointment, charged at the till: the check opens with the appointment and a
    // service line of the service (SALE-F38), so a voucher could pay it.
    const second = await post<{ id: string; number: string }>(context, '/appointment/appointments', {
      customer_id: who.customer.id,
      services: [{ service_id: who.service.id }],
      staff_id: who.member.id,
      start: `${DAY}T15:00`,
    });
    await rowAction(page, 'appointment-list', second.id, 'charge');
    await page.waitForURL(/\/sale\/pos\?order=/);
    expect(psql(`select label from sale_order where appointment_id = '${second.id}'`)).toBe(`${who.customer.name} · ${second.number}`);
    expect(
      psql(`select l.service_id from sale_orderline l join sale_order o on o.id = l.order_id where o.appointment_id = '${second.id}'`),
    ).toBe(who.service.id);
    await page.goto(`${A}/appointment/agenda`);
    await goToDay(page);
    // While its check is open, «Charge» is «Go to the check» and goes back to the same one.
    await expect(view.locator(`[data-testid=appointment-list-row-${second.id}-charge]`)).toHaveAttribute('title', /^Go to the check/);
    await rowAction(page, 'appointment-list', second.id, 'charge');
    await page.waitForURL(/\/sale\/pos\?order=/);
    expect(psql(`select count(*) from sale_order where appointment_id = '${second.id}'`)).toBe('1');
    await page.goto(`${A}/appointment/agenda`);
    await goToDay(page);

    // «Cancel» asks first, with the reason; the appointment stays, cancelled.
    await rowAction(page, 'appointment-list', appointment.id, 'cancel');
    const cancel = page.locator('ion-modal[data-testid=appointment-cancel]');
    await expect(cancel).toContainText(`Cancel ${who.customer.name}'s appointment`);
    await cancel.locator('[data-testid=appointment-cancel-reason] textarea').fill('Ill');
    await expectTextClearOfLabel(cancel.locator('p'), cancel.locator('[data-testid=appointment-cancel-reason]'), 'cancelling an appointment');
    await cancel.locator('[data-testid=appointment-cancel-submit]').click();
    await expect(shown(page).locator(`[data-testid=appointment-list-row][data-id="${appointment.id}"]`)).toContainText('Cancelled');
    expect(psql(`select cancellation_reason from appointment_appointment where id = '${appointment.id}'`)).toBe('Ill');

    // «Repeating»: a series of two, booked by the API, in its table.
    await post(context, '/appointment/recurring', {
      customer_id: who.customer.id,
      services: [{ service_id: who.service.id }],
      staff_id: who.member.id,
      frequency: 'weekly',
      start_date: DAY,
      time: '16:00',
      max_occurrences: 2,
    });
    await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
    await expect(shown(page).locator('[data-testid=appointment-series-row]', { hasText: who.customer.name })).toContainText(
      'After 2 appointments',
    );
    await page.screenshot({ path: shot('appointment-series-desktop') });

    // The customer's card in Customers: «Visit history».
    await page.goto(`${A}/customer/customers/${who.customer.id}`);
    await expect(shown(page).locator('[data-testid=appointment-visits]')).toContainText('Visit history');
    await expect(shown(page).locator('[data-testid=appointment-visit]').first()).toBeVisible();
    await page.screenshot({ path: shot('appointment-customer-card') });
  } finally {
    await context.close();
  }

  // The same agenda on a tablet and on a phone.
  for (const [name, viewport] of Object.entries(VIEWPORTS).filter(([key]) => key !== 'desktop')) {
    const { context: small, page: device } = await ownerPage(browser, '/appointment/agenda', viewport);
    try {
      await goToDay(device);
      await expect(shown(device).getByText(who.customer.name).first()).toBeVisible();
      await device.screenshot({ path: shot(`appointment-list-${name}`) });
      await shown(device).locator('[data-testid=appointment-toolbar-view-staff]').click();
      await expect(shown(device).locator('[data-testid=appointment-grid]')).toBeVisible();
      await device.screenshot({ path: shot(`appointment-grid-${name}`), animations: 'disabled' });
    } finally {
      await small.close();
    }
  }
});

// flow: CUSTOMER-F25 — the old picker only searched, so a new customer meant
// leaving the agenda for Customers and coming back.
test('CUSTOMER-F25: a new customer from «New appointment» without leaving the agenda; what was chosen stays', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const what = await offer(context, NEXT_DAY, 'Colour', 'Bea');
    await goToDay(page, NEXT_DAY);
    const view = shown(page);
    await view.locator('[data-testid=appointment-list-empty], [data-testid=appointment-list-row]').first().waitFor({ state: 'visible' });

    // The service, the professional, the day and a free time first; the customer, last.
    await view.locator('[data-testid=appointment-list-add]').click();
    await chooseServiceStaffAndDay(page, what, NEXT_DAY);
    const form = page.locator('ion-modal[data-testid=appointment-form]');
    await form.locator('[data-testid=appointment-slots-time]', { hasText: /^10:00\s?AM$/ }).click();
    const time = form.locator('[data-testid=appointment-form-time] input');
    await expect(time).toHaveValue(/^10:00\sAM$/);

    // «Customer»: the name is on no card, so the search offers «+ New customer «…»».
    const name = named('Marta');
    await form.locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal]');
    await search.locator('[data-testid=customer-picker-search] input').fill(name);
    await expect(search.locator('[data-testid=customer-picker-empty]')).toBeVisible();
    const quickAdd = search.locator('[data-testid=customer-search-quick-add]');
    await expect(quickAdd).toHaveText(`+ New customer “${name}”`);
    const sizes = [
      ['390', { width: 390, height: 844 }],
      ['834', { width: 834, height: 1112 }],
      ['1440', { width: 1440, height: 900 }],
    ] as const;
    for (const [label, size] of sizes) {
      await page.setViewportSize(size);
      await expect(quickAdd).toBeInViewport({ ratio: 1 });
      await page.screenshot({ path: shot(`CUSTOMER-F25-${label}`) });
    }

    // Name (what was typed) and phone; «Create and assign» leaves her chosen in the appointment.
    await quickAdd.click();
    await expect(search.locator('[data-testid=customer-search-quick-name] input')).toHaveValue(name);
    // A phone that is not one of its country is refused under it, and the reason goes once it is corrected (hub#3322).
    const phoneField = search.locator('[data-testid=customer-search-quick-phone]');
    await phoneField.locator('input').fill('123');
    await search.locator('[data-testid=customer-search-quick-submit]').click();
    await expect(phoneField).toHaveClass(/ion-invalid/);
    await capturedAtSizes(page, 'CUSTOMER-F25-phone-refused', REVIEW_SIZES, () => expect(phoneField).toHaveClass(/ion-invalid/));
    const phone = aPhone();
    await phoneField.locator('input').fill(phone);
    await expect(phoneField).not.toHaveClass(/ion-invalid/);
    await capturedAtSizes(page, 'CUSTOMER-F25-phone-corrected', REVIEW_SIZES, () => expect(phoneField).not.toHaveClass(/ion-invalid/));
    await search.locator('[data-testid=customer-search-quick-submit]').click();
    await expect(search).toBeHidden();
    await expect(form.locator('[data-testid=customer-search-trigger]')).toHaveText(name);
    await expect(form.locator('[data-testid=appointment-form-services] ion-chip')).toHaveText([what.service.name]);
    await expect(form.locator('[data-testid=appointment-form-staff] input')).toHaveValue(what.member.full_name);
    await expect(form.locator('[data-testid=appointment-form-day] input')).toHaveValue(dayAsShown(NEXT_DAY));
    await expect(time).toHaveValue(/^10:00\sAM$/);

    // «Add appointment» books it with her; her card is a walk-in («En el local») with the phone.
    await form.locator('[data-testid=appointment-form-submit]').click();
    await expect(view.locator('[data-testid=appointment-list-row]', { hasText: name })).toContainText(what.member.full_name);
    const card = JSON.parse(psql(`select row_to_json(c) from (select id, source, phone from customer_customer where name = '${name}') c`)) as {
      id: string;
      source: string;
      phone: string;
    };
    expect([card.source, card.phone]).toEqual(['walk_in', `+34${phone}`]);
    expect(psql(`select count(*) from appointment_appointment where customer_id = '${card.id}' and staff_id = '${what.member.id}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
