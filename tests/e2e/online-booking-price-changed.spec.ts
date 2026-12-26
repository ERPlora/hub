// A service whose price and length the business changes while a customer without a session has the booking page open,
// in each of the three sizes: «Book» books nothing and says so in sight, the page shows the service as it is now with
// what she chose and typed, and booking again books it at that price and length.
// flow: ONLINE_BOOKING-F01
import { expect, test } from '@playwright/test';

import { aMonday, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { cast, fillTheBookingPage, keepTheBusiness, ownerAndCustomer } from './online-booking-helpers';
import { psql } from './psql';
import { noHorizontalScroll, post, settled } from './service-helpers';

const { named } = keepTheBusiness('E2E Price changed');
const CHANGED =
  'The price or the length of a service changed while you were booking: the page shows it now. Check it and book again.';

REVIEW_SIZES.forEach((vp, index) => {
  test(`a service changed while she books is said, shown as it is now and booked so at ${vp.label}`, async ({ browser }) => {
    const { context, booking, leave } = await ownerAndCustomer(browser, vp);
    const day = aMonday(index);
    try {
      const salon = await cast(context, named(vp.label), day);
      const part = (name: string) => booking.locator(`[data-testid="ob-preview-${name}"]`);
      const cut = part(`service-${salon.service.id}`);
      const customer = named(`Marta ${vp.label}`);
      await fillTheBookingPage(booking, salon, day, customer);
      await expect(cut).toContainText('€20.00 · 30 min');
      await part('notes').locator('textarea').fill('Short, please');

      await post(context, '/service/services/update', { id: salon.service.id, price: 2500, duration_minutes: 45 }, 200);
      await part('book').click();
      await expect(part('form-error')).toContainText(CHANGED);
      await expect(cut).toContainText('€25.00 · 45 min');
      await expect(part('name').locator('input')).toHaveValue(customer);
      await expect(part('notes').locator('textarea')).toHaveValue('Short, please');
      expect(psql(`select count(*) from appointment_appointment where customer_name = '${customer}'`)).toBe('0');
      await noHorizontalScroll(booking, `the booking page at ${vp.label}`);
      await part('form-error').scrollIntoViewIfNeeded();
      await settled(booking);
      await capture(booking, `online-booking-price-changed-${vp.label}`);

      // 10:00 is still free with the longer service: it stays chosen.
      await part('book').click();
      await expect(part('booked')).toContainText('Booking APT-');
      await expect(part('booked-services')).toContainText('€25.00');
      expect(psql(`select duration_minutes from appointment_appointment where customer_name = '${customer}'`)).toBe('45');
    } finally {
      await leave();
    }
  });
});
