// flow: APPOINTMENT-F17, APPOINTMENT-F04, SALE-F22, SALE-F26 — an appointment of two services charged in two parts at the
// till, end to end between the agenda and Sales. The panel says the price booked with another professional too; with
// the check open it refuses her and keeps the notes; the first part leaves «Go to the check» on what is left, the last
// one charges the appointment, and voiding a part makes «Charge» ask only for that part, even with its service archived
// meanwhile. In another one, what was left is taken off at the till: the check closes and the appointment is charged with
// what was paid. Everything the run creates is named «e2e Apt Parts <stamp>…» and deleted before and after each test.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { aMonday, cleanSalonAndCards, openForACut, REVIEW_SIZES } from './appointment-helpers';
import { spanishMobile } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, type SaleOut, stamp } from './sale-helpers';
import { capturedAtSizes, ownerPage, pick, post, rowAction } from './service-helpers';

const TAG = `e2e Apt Parts ${stamp()}`;
const DAY = aMonday();
const CHECK_OPEN = 'This appointment has a check open in the till: charge it or void it there first.';

function cleanUp(): void {
  cleanSales();
  cleanSalonAndCards(TAG);
}

test.beforeEach(cleanUp);
test.afterAll(() => {
  cleanUp();
  restoreDrawer();
});

interface Booked {
  id: string;
  cut: string;
  colour: string;
  other: string;
}

/** A cut (€20.00) and a colour (€45.00) booked with Ana; Leo does the same cut at €80.00. */
async function bookTwoServices(context: BrowserContext): Promise<Booked> {
  const { service, member } = await openForACut(context, TAG, DAY);
  const colour = await post<{ id: string; name: string }>(context, '/service/services', {
    name: `${TAG} Color`,
    price: 4500,
    duration_minutes: 60,
    tax_category_key: 'service.generic',
  });
  const leo = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: `${TAG} Leo`, last_name: 'Ruiz' });
  await post(context, '/service/assignments/assign', { service_id: colour.id, member_id: member.id }, 200);
  await post(context, '/service/assignments/assign', { service_id: colour.id, member_id: leo.id }, 200);
  await post(context, '/service/assignments/assign', { service_id: service.id, member_id: leo.id, custom_price: 8000 }, 200);
  const customer = await post<{ id: string }>(context, '/customer/customers', { name: `${TAG} Marta`, phone: spanishMobile() });
  const booked = await post<{ id: string }>(context, '/appointment/appointments', {
    customer_id: customer.id,
    services: [{ service_id: service.id }, { service_id: colour.id }],
    staff_id: member.id,
    start: `${DAY}T10:00`,
  });
  return { id: booked.id, cut: service.id, colour: colour.id, other: leo.full_name };
}

const form = (page: Page) => page.locator('ion-modal[data-testid=appointment-form]');

async function agenda(page: Page): Promise<void> {
  await page.goto(`${A}/appointment/agenda`);
  await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), DAY);
}

const chargeButton = (page: Page, id: string) => shown(page).locator(`[data-testid=appointment-list-row-${id}-charge]`);

/** The lines still to pay of the appointment's open check. */
const unpaid = (appointmentId: string): string[] =>
  psql(
    `select l.id from sale_orderline l join sale_order o on o.id = l.order_id where o.appointment_id = '${appointmentId}' and o.status = 'open' and l.sale_id is null and l.removed_at is null order by l.position`,
  )
    .split('\n')
    .filter(Boolean);

/** «Charge» or «Go to the check» on its row: the till with `total` to pay. Returns the check. */
async function opensTheTillWith(page: Page, appointmentId: string, total: RegExp): Promise<string> {
  await rowAction(page, 'appointment-list', appointmentId, 'charge');
  await page.waitForURL(/\/sale\/pos/);
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(total);
  return psql(`select order_id from appointment_appointment where id = '${appointmentId}'`);
}

/** Charges `lines` of the check by card, and lets Appointments hear of it. */
async function pay(context: BrowserContext, orderId: string, lines: string[]): Promise<SaleOut> {
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  const card = methods.data.rows.find((row) => row.type === 'card')?.id;
  const sale = await chargeByApi(context, { order_id: orderId, line_ids: lines, payments: [{ method_id: card }] });
  relayPass();
  return sale;
}

const saleOf = (appointmentId: string): string => psql(`select coalesce(sale_id::text, '-') from appointment_appointment where id = '${appointmentId}'`);

test('an appointment is charged in two parts, and a part voided is the only one asked for again', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const booked = await bookTwoServices(context);

    // The panel says what is saved: another professional alone keeps the €65.00 booked.
    await agenda(page);
    await rowAction(page, 'appointment-list', booked.id, 'edit');
    await expect(form(page).locator('[data-testid=appointment-form-total]')).toContainText('65.00');
    await pick(page, 'appointment-form-staff', `${TAG} Leo`, booked.other);
    await capturedAtSizes(page, 'APPOINTMENT-F04-total-as-booked', REVIEW_SIZES, async () => {
      await expect(form(page).locator('[data-testid=appointment-form-total]')).toContainText('65.00');
    });
    await form(page).locator('[data-testid=appointment-form-submit]').click();
    await expect(form(page)).toBeHidden();
    expect(psql(`select sum(price) from appointment_appointmentservice where appointment_id = '${booked.id}'`)).toBe('6500');

    // With the check open, another professional is refused, and the notes still change.
    const orderId = await opensTheTillWith(page, booked.id, /65\.00/);
    await agenda(page);
    await rowAction(page, 'appointment-list', booked.id, 'edit');
    await pick(page, 'appointment-form-staff', `${TAG} Ana`, `${TAG} Ana`);
    await form(page).locator('[data-testid=appointment-form-submit]').click();
    await expect(form(page)).toContainText(CHECK_OPEN);
    await capturedAtSizes(page, 'APPOINTMENT-F17-check-open-refuses', REVIEW_SIZES, async () => {
      await expect(form(page)).toContainText(CHECK_OPEN);
    });
    await post(context, '/appointment/appointments/update', { id: booked.id, notes: 'Pays in two parts' }, 200);

    // One part: the appointment goes on with «Go to the check», on what is left.
    const [cutLine] = unpaid(booked.id);
    const first = await pay(context, orderId, [cutLine]);
    expect(saleOf(booked.id)).toBe('-');
    await agenda(page);
    await expect(chargeButton(page, booked.id)).toHaveAttribute('title', /^Go to the check/);
    expect(await opensTheTillWith(page, booked.id, /45\.00/)).toBe(orderId);

    // The last part charges it, and Appointments took every event.
    const last = await pay(context, orderId, unpaid(booked.id));
    expect(saleOf(booked.id)).toBe(last.id);
    await agenda(page);
    await expect(chargeButton(page, booked.id)).toHaveAttribute('disabled', /.*/);
    await capturedAtSizes(page, 'APPOINTMENT-F17-charged-in-parts', REVIEW_SIZES, async () => {
      await expect(shown(page).locator('[data-testid=appointment-toolbar-calendar]')).toBeVisible();
    });
    const failing = `select e.name || ' ' || d.last_error from base_eventdelivery d join live_outboxevent e on e.id = d.event_id where e.payload->>'appointment_id' = '${booked.id}' and d.app_label = 'appointment' and d.last_error <> ''`;
    expect(psql(failing)).toBe('');

    // The cut's part voided, its service archived meanwhile: «Charge» opens a check with the cut alone, as booked.
    await post(context, '/sale/sales/void', { sale_id: first.id, reason: 'Wrong card' }, 200);
    relayPass();
    await post(context, '/service/services/archive', { id: booked.cut }, 200);
    await agenda(page);
    const again = await opensTheTillWith(page, booked.id, /20\.00/);
    expect(again).not.toBe(orderId);
    expect(unpaid(booked.id)).toHaveLength(1);
    await capturedAtSizes(page, 'APPOINTMENT-F17-only-the-voided-part', REVIEW_SIZES, async () => {
      await expect(shown(page).locator('[data-testid=pos-till]')).toBeVisible();
    });
    const repaid = await pay(context, again, unpaid(booked.id));
    expect(saleOf(booked.id)).toBe(repaid.id);
  } finally {
    await context.close();
  }
});

test('taking off at the till all that was left charges the appointment with what was paid', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const booked = await bookTwoServices(context);
    await agenda(page);
    const orderId = await opensTheTillWith(page, booked.id, /65\.00/);
    const [cutLine, colourLine] = unpaid(booked.id);
    const paid = await pay(context, orderId, [cutLine]);
    await expect(shown(page).locator('[data-testid=pos-total]')).toContainText('45.00');

    await shown(page).locator(`[data-testid=pos-line-${colourLine}] [data-testid=pos-qty-minus]`).click();
    await expect.poll(() => psql(`select status from sale_order where id = '${orderId}'`)).toBe('completed');
    await capturedAtSizes(page, 'SALE-F26-check-closed-when-emptied', REVIEW_SIZES, async () => {
      await expect(page.locator(`[data-testid=pos-line-${colourLine}]`)).toHaveCount(0);
    });
    relayPass();
    expect(saleOf(booked.id)).toBe(paid.id);

    await agenda(page);
    await expect(chargeButton(page, booked.id)).toHaveAttribute('disabled', /.*/);
  } finally {
    await context.close();
  }
});
