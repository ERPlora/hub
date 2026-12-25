// flow: ONLINE_BOOKING-F01 APPOINTMENT-F17 APPOINTMENT-F01
// A service made «Free» that still keeps a price on its card, in each of the three sizes: the booking page tells the
// customer «Free», she books it, and «Charge» on her appointment opens its check at the till at €0.00, not at that
// price. Booking it from the agenda says €0.00 too.
import { expect, test } from '@playwright/test';

import { aMonday, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { pickDay } from './date-time-fields';
import { cast, keepTheBusiness } from './online-booking-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll, ownerPage, pick, post, rowAction, settled } from './service-helpers';
import { A } from './stack';

const TAG = 'E2E Free';
const RUN = Date.now().toString(36);
const named = (label: string): string => `${TAG} ${label} ${RUN}`;
keepTheBusiness(TAG);

REVIEW_SIZES.forEach((vp, index) => {
  test(`a service shown as «Free» is charged at nothing at ${vp.label}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', vp);
    const visitor = `10.${200 + index}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const hers = await browser.newContext({ viewport: vp, locale: 'en-GB', extraHTTPHeaders: { 'X-Forwarded-For': visitor } });
    const day = aMonday(index);
    try {
      const { service, member } = await cast(context, named(vp.label), day);
      await post(context, '/service/services/update', { id: service.id, pricing_type: 'free' }, 200);
      expect(psql(`select price from service_service where id = '${service.id}'`)).toBe('2000');

      const booking = await hers.newPage();
      await booking.goto(`${A}/p/a/book`);
      const part = (name: string) => booking.locator(`[data-testid="ob-preview-${name}"]`);
      await expect(part(`service-${service.id}`)).toContainText('Free');
      await part(`service-${service.id}`).click();
      await pickDay(booking, part('day'), day);
      await part('time-10:00').click();
      await part('name').locator('input').fill(named('Marta'));
      await part('phone').locator('input').fill(`6${String(Date.now() + index * 7919).slice(-8)}`);
      await part('book').click();
      await expect(part('booked')).toContainText('Booking APT-');
      const number = ((await part('booked').textContent()) ?? '').match(/APT-\d{8}-\d{4}/)![0];
      const id = psql(`select id from appointment_appointment where number = '${number}'`);

      await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
      await shown(page).locator('[data-testid=appointment-list-add]').click();
      const form = page.locator('ion-modal[data-testid=appointment-form]');
      await pick(page, 'appointment-form-service-add', RUN, service.name);
      await pick(page, 'appointment-form-staff', RUN, member.full_name);
      await expect(form.locator('[data-testid=appointment-form-total]')).toContainText('€0.00');
      await settled(page);
      await capture(page, `appointment-free-service-form-${vp.label}`);

      await page.goto(`${A}/appointment/agenda`);
      await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
      await rowAction(page, 'appointment-list', id, 'charge');
      await page.waitForURL(/\/sale\/pos\?order=/);
      const order = new URL(page.url()).searchParams.get('order');
      expect(psql(`select unit_price from sale_orderline where order_id = '${order}'`)).toBe('0');
      if (vp.width >= 800) await expect(shown(page).locator('[data-testid=pos-total]')).toContainText('€0.00');
      await noHorizontalScroll(page, `the check at ${vp.label}`);
      await settled(page);
      await capture(page, `appointment-free-service-till-${vp.label}`);
    } finally {
      await hers.close();
      await context.close();
    }
  });
});
