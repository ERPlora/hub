// flow: ONLINE_BOOKING-F01 APPOINTMENT-F17 APPOINTMENT-F01
// A service made «Free» that still keeps a price on its card, in each of the three sizes: the booking page tells the
// customer «Free», she books it, and «Charge» on her appointment opens its check at the till at €0.00, not at that
// price. Booking it from the agenda says €0.00 too.
import { expect, test } from '@playwright/test';

import { aMonday, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { pickDay } from './date-time-fields';
import { cast, chargedAtTheTill, fillTheBookingPage, keepTheBusiness, ownerAndCustomer } from './online-booking-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll, pick, post, settled } from './service-helpers';

const { run, named } = keepTheBusiness('E2E Free');

REVIEW_SIZES.forEach((vp, index) => {
  test(`a service shown as «Free» is charged at nothing at ${vp.label}`, async ({ browser }) => {
    const { context, page, booking, leave } = await ownerAndCustomer(browser, vp);
    const day = aMonday(index);
    try {
      const { service, member } = await cast(context, named(vp.label), day);
      await post(context, '/service/services/update', { id: service.id, pricing_type: 'free' }, 200);
      expect(psql(`select price from service_service where id = '${service.id}'`)).toBe('2000');

      const part = (name: string) => booking.locator(`[data-testid="ob-preview-${name}"]`);
      await fillTheBookingPage(booking, { service, member }, day, named('Marta'));
      await expect(part(`service-${service.id}`)).toContainText('Free');
      await part('book').click();
      await expect(part('booked')).toContainText('Booking APT-');
      const number = ((await part('booked').textContent()) ?? '').match(/APT-\d{8}-\d{4}/)![0];

      await pickDay(page, shown(page).locator('[data-testid=appointment-toolbar-calendar]'), day);
      await shown(page).locator('[data-testid=appointment-list-add]').click();
      const form = page.locator('ion-modal[data-testid=appointment-form]');
      await pick(page, 'appointment-form-service-add', run, service.name);
      await pick(page, 'appointment-form-staff', run, member.full_name);
      await expect(form.locator('[data-testid=appointment-form-total]')).toContainText('€0.00');
      await settled(page);
      await capture(page, `appointment-free-service-form-${vp.label}`);

      expect(await chargedAtTheTill(page, number, day)).toBe('0');
      if (vp.width >= 800) await expect(shown(page).locator('[data-testid=pos-total]')).toContainText('€0.00');
      await noHorizontalScroll(page, `the check at ${vp.label}`);
      await settled(page);
      await capture(page, `appointment-free-service-till-${vp.label}`);
    } finally {
      await leave();
    }
  });
});
