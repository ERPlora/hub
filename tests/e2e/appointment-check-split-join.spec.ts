// flow: APPOINTMENT-F17, SALE-F23, SALE-F24 — the check of an appointment split at the till is charged in two checks:
// the agenda goes to what is left and never opens a third one, and the last part charges the appointment. Two
// appointments whose checks are joined are charged by one sale. Everything the run creates is named «e2e Apt Join
// <stamp>…» and deleted before and after each test.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, REVIEW_SIZES } from './appointment-helpers';
import { agendaOn, bookTwoServices, chargeButton, openCheck, opensTheTillWith, pay, saleOf } from './appointment-till-helpers';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { capturedAtSizes, ownerPage, post } from './service-helpers';

const TAG = `e2e Apt Join ${stamp()}`;
const DAY = aMonday();

function cleanUp(): void {
  cleanSales();
  cleanSalonAndCards(TAG);
}

test.beforeEach(cleanUp);
test.afterAll(() => {
  cleanUp();
  restoreDrawer();
});

/** The lines still to pay of a check. */
const unpaid = (orderId: string): string[] =>
  psql(`select id from sale_orderline where order_id = '${orderId}' and sale_id is null and removed_at is null order by position`)
    .split('\n')
    .filter(Boolean);

const openChecks = (): string => psql(`select count(distinct o.id) from sale_order o join sale_orderline l on l.order_id = o.id where o.status = 'open' and l.name like '${TAG}%'`);

/** The agenda with the row of `appointmentId` charged: «Charge» is greyed out. */
async function chargedInTheAgenda(page: Page, appointmentId: string): Promise<void> {
  await expect(chargeButton(page, appointmentId)).toHaveAttribute('disabled', /.*/);
}

test('the check of an appointment split in two is charged in two checks, and the agenda goes to what is left', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const booked = await bookTwoServices(context, TAG, DAY);
    await agendaOn(page, DAY);
    const first = await opensTheTillWith(page, booked.id, /65\.00/);
    const [, colour] = unpaid(first);
    const parts = await post<{ new_order: { id: string } }>(context, '/sale/orders/split', { order_id: first, line_ids: [colour] }, 200);
    const second = parts.new_order.id;

    await pay(context, first, unpaid(first));
    expect(saleOf(booked.id)).toBe('-');
    await agendaOn(page, DAY);
    await expect(chargeButton(page, booked.id)).toHaveAttribute('title', /^Go to the check/);
    expect(await opensTheTillWith(page, booked.id, /45\.00/)).toBe(second);
    expect(openChecks()).toBe('1');
    await capturedAtSizes(page, 'APPOINTMENT-F17-what-the-split-left', REVIEW_SIZES, async () => {
      await expect(shown(page).locator('[data-testid=pos-till]')).toBeVisible();
    });

    const last = await pay(context, second, unpaid(second));
    expect(saleOf(booked.id)).toBe(last.id);
    await agendaOn(page, DAY);
    await chargedInTheAgenda(page, booked.id);
  } finally {
    await context.close();
  }
});

/** A second appointment of `first`'s customer: the same cut with Leo, an hour later. */
async function another(context: BrowserContext, first: { id: string; cut: string }): Promise<string> {
  const [customer, leo] = [
    psql(`select customer_id from appointment_appointment where id = '${first.id}'`),
    psql(`select id from staff_member where first_name = '${TAG} Leo'`),
  ];
  const booked = await post<{ id: string }>(context, '/appointment/appointments', {
    customer_id: customer,
    services: [{ service_id: first.cut }],
    staff_id: leo,
    start: `${DAY}T12:00`,
  });
  return booked.id;
}

test('two appointments whose checks are joined are both charged by the one sale', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await drawerOff(context);
    const mother = await bookTwoServices(context, TAG, DAY);
    const daughter = await another(context, mother);
    const [joined, stays] = [(await openCheck(context, mother.id)).order, (await openCheck(context, daughter)).order];
    await post(context, '/sale/orders/merge', { from_order_id: joined, to_order_id: stays }, 200);
    relayPass();

    await agendaOn(page, DAY);
    expect(await opensTheTillWith(page, mother.id, /145\.00/)).toBe(stays);
    expect(openChecks()).toBe('1');
    const sale = await pay(context, stays, unpaid(stays));
    expect([saleOf(mother.id), saleOf(daughter)]).toEqual([sale.id, sale.id]);
    await agendaOn(page, DAY);
    await capturedAtSizes(page, 'APPOINTMENT-F17-both-charged', REVIEW_SIZES, async () => {
      await expect(shown(page).locator('[data-testid=appointment-toolbar-calendar]')).toBeVisible();
    });
    await chargedInTheAgenda(page, mother.id);
    await chargedInTheAgenda(page, daughter);
  } finally {
    await context.close();
  }
});
