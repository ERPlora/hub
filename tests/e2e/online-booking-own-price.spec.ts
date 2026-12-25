// flow: ONLINE_BOOKING-F01 ONLINE_BOOKING-F10 APPOINTMENT-F17
// A professional with a price and a length of their own, in each of the three sizes: the booking page tells «From…»
// with no preference and theirs once chosen, and that same price is what the booking, her link and the till say.
import { expect, test } from '@playwright/test';

import { aMonday, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { cast, chargedAtTheTill, fillTheBookingPage, keepTheBusiness, ownerAndCustomer } from './online-booking-helpers';
import { noHorizontalScroll, post, settled } from './service-helpers';

const { named } = keepTheBusiness('E2E Own price');

REVIEW_SIZES.forEach((vp, index) => {
  test(`the price of the professional chosen is told, booked and charged at ${vp.label}`, async ({ browser }) => {
    const { context, page, booking, leave } = await ownerAndCustomer(browser, vp);
    const day = aMonday(index);
    try {
      const salon = await cast(context, named(vp.label), day);
      const leo = await post<{ id: string; full_name: string }>(context, '/staff/members', { first_name: `${named(vp.label)} Leo`, last_name: 'Gil' });
      await post(context, '/service/assignments/assign', { service_id: salon.service.id, member_id: leo.id, custom_price: 8000, custom_duration: 60 }, 200);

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

      expect(await chargedAtTheTill(page, number, day)).toBe('8000');
    } finally {
      await leave();
    }
  });
});
