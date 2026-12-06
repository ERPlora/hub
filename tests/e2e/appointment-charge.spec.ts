// «Charge» from the agenda to the till, in Chrome (WORKBOOK APPOINTMENT-F17, SALE-F26): an appointment of
// a professional who does the haircut at her own price (Services · «Who does it») is charged from its row;
// the till opens with that check on screen — titled «customer · number», its service line at the price
// booked, not the catalog's, with her name under it — and back on the agenda the row says «Go to the
// check», which returns to the same check (one per appointment). Everything is named «E2E Apt Charge …»
// and removed before and after.
import { expect, test } from '@playwright/test';

import { shot } from './captures';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { aMonday, salonCleanUp } from './appointment-helpers';
import { cardDeletes } from './customer-helpers';
import { pickDay } from './date-time-fields';
import { ownerPage, post, rowAction } from './service-helpers';

const TAG = 'E2E Apt Charge';
const RUN = Date.now().toString(36);
const named = (label: string): string => `${TAG} ${label} ${RUN}`;

const DAY = aMonday();

function cleanUp(): void {
  psql([...salonCleanUp(TAG), ...cardDeletes(`select id from customer_customer where name like '${TAG}%'`)].join('; '));
}

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

test('«Charge» ends on the till with the appointment’s check, at the price booked, and «Go to the check» returns to it @smoke', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const customer = await post<{ id: string; name: string }>(context, '/customer/customers', {
      name: named('Marta'),
      phone: `6${String(Date.now()).slice(-8)}`,
    });
    const service = await post<{ id: string }>(context, '/service/services', {
      name: named('Haircut'),
      price: 2000,
      duration_minutes: 30,
      tax_category_key: 'service.generic',
    });
    const member = await post<{ id: string }>(context, '/staff/members', { first_name: named('Ana'), last_name: 'Senior' });
    // Ana does the haircut at her own price: €30.00, not the catalog's €20.00.
    await post(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id, custom_price: 3000 }, 200);
    await post(context, '/schedule/special_days', {
      date: DAY,
      name: named('Open'),
      is_closed: false,
      intervals: [{ open_time: '09:00', close_time: '18:00' }],
    });
    const booked = await post<{ id: string; number: string; total: number }>(context, '/appointment/appointments', {
      customer_id: customer.id,
      services: [{ service_id: service.id }],
      staff_id: member.id,
      start: `${DAY}T10:00`,
    });
    expect(booked.total).toBe(3000);

    await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), DAY);
    await rowAction(page, 'appointment-list', booked.id, 'charge');
    await page.waitForURL(/\/sale\/pos\?order=/);
    const orderId = new URL(page.url()).searchParams.get('order');
    const till = shown(page);
    await expect(till.locator('[data-testid=pos-check-title]')).toHaveValue(`${customer.name} · ${booked.number}`);
    const lineId = psql(`select id from sale_orderline where order_id = '${orderId}'`);
    await expect(till.locator(`[data-testid=pos-line-${lineId}]`)).toContainText(named('Haircut'));
    await expect(till.locator(`[data-testid=pos-line-${lineId}-staff]`)).toHaveText(`${named('Ana')} Senior`);
    await expect(till.locator('[data-testid=pos-total]')).toContainText('30.00');
    await page.screenshot({ path: shot('appointment-charge-till') });

    // Back on the agenda: «Go to the check» returns to the same one.
    await page.goto(`${A}/appointment/agenda`);
    await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), DAY);
    await expect(shown(page).locator(`[data-testid=appointment-list-row-${booked.id}-charge]`)).toHaveAttribute('title', /^Go to the check/);
    await rowAction(page, 'appointment-list', booked.id, 'charge');
    await page.waitForURL(new RegExp(`/sale/pos\\?order=${orderId}`));
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`${customer.name} · ${booked.number}`);
    expect(psql(`select count(*) from sale_order where appointment_id = '${booked.id}'`)).toBe('1');
  } finally {
    await context.close();
  }
});
