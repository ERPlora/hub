// flow: APPOINTMENT-F17, APPOINTMENT-F04, SALE-F22, SALE-F26 — an appointment of two services charged in two parts at the
// till, end to end between the agenda and Sales. The panel says the price booked with another professional too; with
// the check open it refuses her and keeps the notes; the first part leaves «Go to the check» on what is left, the last
// one charges the appointment, and voiding a part makes «Charge» ask only for that part, even with its service archived
// meanwhile. In another one, what was left is taken off at the till: the check closes and the appointment is charged with
// what was paid. Everything the run creates is named «e2e Apt Parts <stamp>…» and deleted before and after each test.
import { expect, type Page, test } from '@playwright/test';

import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { aMonday, cleanSalonAndCards, REVIEW_SIZES } from './appointment-helpers';
import { agendaOn, bookTwoServices, chargeButton, opensTheTillWith, pay, saleOf } from './appointment-till-helpers';
import { cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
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

const form = (page: Page) => page.locator('ion-modal[data-testid=appointment-form]');

/** The lines still to pay of the appointment's open check. */
const unpaid = (appointmentId: string): string[] =>
  psql(
    `select l.id from sale_orderline l join sale_order o on o.id = l.order_id where o.appointment_id = '${appointmentId}' and o.status = 'open' and l.sale_id is null and l.removed_at is null order by l.position`,
  )
    .split('\n')
    .filter(Boolean);

test('an appointment is charged in two parts, and a part voided is the only one asked for again', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const booked = await bookTwoServices(context, TAG, DAY);

    // The panel says what is saved: another professional alone keeps the €65.00 booked.
    await agendaOn(page, DAY);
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
    await agendaOn(page, DAY);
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
    await agendaOn(page, DAY);
    await expect(chargeButton(page, booked.id)).toHaveAttribute('title', /^Go to the check/);
    expect(await opensTheTillWith(page, booked.id, /45\.00/)).toBe(orderId);

    // The last part charges it, and Appointments took every event.
    const last = await pay(context, orderId, unpaid(booked.id));
    expect(saleOf(booked.id)).toBe(last.id);
    await agendaOn(page, DAY);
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
    await agendaOn(page, DAY);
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
    const booked = await bookTwoServices(context, TAG, DAY);
    await agendaOn(page, DAY);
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

    await agendaOn(page, DAY);
    await expect(chargeButton(page, booked.id)).toHaveAttribute('disabled', /.*/);
  } finally {
    await context.close();
  }
});
