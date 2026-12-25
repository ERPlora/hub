// flow: ONLINE_BOOKING-F01 ONLINE_BOOKING-F10 APPOINTMENT-F17
// A professional with a price and a length of their own, in each of the three sizes: the booking page tells «From…»
// with no preference and theirs once chosen, and that same price is what the booking, her link and the till say.
import { expect, test } from '@playwright/test';

import { aMonday, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { cast, fillTheBookingPage, keepTheBusiness } from './online-booking-helpers';
import { pickDay } from './date-time-fields';
import { shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll, ownerPage, post, rowAction, settled } from './service-helpers';

const TAG = 'E2E Own price';
const RUN = Date.now().toString(36);
const named = (label: string): string => `${TAG} ${label} ${RUN}`;
keepTheBusiness(TAG);

REVIEW_SIZES.forEach((vp, index) => {
  test(`the price of the professional chosen is told, booked and charged at ${vp.label}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', vp);
    const visitor = `10.${220 + index}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const hers = await browser.newContext({ viewport: vp, locale: 'en-GB', extraHTTPHeaders: { 'X-Forwarded-For': visitor } });
    const day = aMonday(index);
    try {
      const salon = await cast(context, named(vp.label), day);
      const leo = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: `${named(vp.label)} Leo`, last_name: 'Gil' });
      await post(context, '/service/assignments/assign', { service_id: salon.service.id, member_id: leo.id, custom_price: 8000, custom_duration: 60 }, 200);

      const booking = await hers.newPage();
      const part = (name: string) => booking.locator(`[data-testid="ob-preview-${name}"]`);
      const cut = part(`service-${salon.service.id}`);
      await fillTheBookingPage(booking, salon, day, named('Marta'));
      await expect(cut).toContainText('From €20.00 · 30 min');
      await part('staff').click();
      await booking.locator('ion-popover.select-popover ion-radio').filter({ hasText: leo.full_name }).click();
      await expect(cut).toContainText('€80.00 · 60 min');
      await expect(cut).not.toContainText('From');
      await noHorizontalScroll(booking, `the booking page at ${vp.label}`);
      await cut.scrollIntoViewIfNeeded();
      await settled(booking);
      await capture(booking, `online-booking-own-price-page-${vp.label}`);

      await part('time-10:00').click();
      await part('book').click();
      await expect(part('booked')).toContainText('Booking APT-');
      await expect(part('booked-services')).toContainText('€80.00');
      await capture(booking, `online-booking-own-price-booked-${vp.label}`);
      const number = ((await part('booked').textContent()) ?? '').match(/APT-\d{8}-\d{4}/)![0];
      await booking.goto((await part('token').locator('a').getAttribute('href'))!);
      await expect(part('status')).toContainText(`${salon.service.name} · €80.00`);
      await noHorizontalScroll(booking, `her link at ${vp.label}`);
      await capture(booking, `online-booking-own-price-link-${vp.label}`);

      const id = psql(`select id from appointment_appointment where number = '${number}'`);
      await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
      await rowAction(page, 'appointment-list', id, 'charge');
      await page.waitForURL(/\/sale\/pos\?order=/);
      const order = new URL(page.url()).searchParams.get('order');
      expect(psql(`select unit_price from sale_orderline where order_id = '${order}'`)).toBe('8000');
    } finally {
      await hers.close();
      await context.close();
    }
  });
});
