// flow: ONLINE_BOOKING-F01 ONLINE_BOOKING-F11
// Two customers on the booking page of a business with one professional, at the same time, in each of the three sizes and
// in Spanish: both choose the same service, day and time, and the first one books it. The second one is told that her
// time is no longer free, with the notice on screen, and finds it gone from the free times with her name, mobile and
// note still written; nothing of the first customer reaches her page. The first one cancels on the page she booked on,
// which then says only that; the second one, who taps the same day again, finds the time free and books it.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { aMonday } from './appointment-helpers';
import { capture } from './captures';
import { pickDay } from './date-time-fields';
import { cast, keepTheBusiness } from './online-booking-helpers';
import { THREE_SIZES } from './page-on-view';
import { noHorizontalScroll, ownerPage } from './service-helpers';
import { A } from './stack';

const TAG = 'E2E TC';
const RUN = Date.now().toString(36);
const named = (label: string): string => `${TAG} ${label} ${RUN}`;
/** A Spanish mobile unique to the run and to the customer (`6` + eight digits). */
const mobile = (n: number): string => `6${String(Date.now() + n * 7919).slice(-8)}`;
keepTheBusiness(TAG);

/** The booking page open for a customer of her own device, without a session. */
async function customer(browser: Browser, viewport: { width: number; height: number }, n: number): Promise<Page> {
  const address = `10.${100 + n}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const context = await browser.newContext({ viewport, locale: 'es-ES', extraHTTPHeaders: { 'X-Forwarded-For': address } });
  const page = await context.newPage();
  await page.goto(`${A}/p/a/book`);
  return page;
}

const part = (page: Page, name: string) => page.locator(`[data-testid="ob-preview-${name}"]`);

async function fillIn(page: Page, service: string, day: string, name: string, phone: string): Promise<void> {
  await part(page, `service-${service}`).click();
  await pickDay(page, part(page, 'day'), day);
  await part(page, 'time-10:00').click();
  await part(page, 'name').locator('input').fill(name);
  await part(page, 'phone').locator('input').fill(phone);
}

THREE_SIZES.forEach((vp, index) => {
  test(`a time another customer has just taken is offered no more at ${vp.label}`, async ({ browser }) => {
    const { context: owner } = await ownerPage(browser, '/online_booking/bookings', vp);
    const first = await customer(browser, vp, 2 * index);
    const second = await customer(browser, vp, 2 * index + 1);
    const day = aMonday(index);
    try {
      const { service } = await cast(owner, named(vp.label), day);
      await Promise.all([first.reload(), second.reload()]);
      const marta = named('Marta');
      const lucia = named('Lucía');
      const phone = mobile(2 * index + 1);
      await fillIn(first, service.id, day, marta, mobile(2 * index));
      await fillIn(second, service.id, day, lucia, phone);
      await part(second, 'notes').locator('textarea').fill('Pelo muy corto');

      await part(first, 'book').click();
      await expect(part(first, 'booked')).toContainText('Reserva APT-');
      const number = ((await part(first, 'booked').textContent()) ?? '').match(/APT-\d{8}-\d{4}/)![0];

      await part(second, 'book').click();
      await expect(part(second, 'form-error')).toContainText('Esa hora ya no está libre. Elige otra.');
      await expect(part(second, 'form-error')).toBeInViewport({ ratio: 1 });
      await expect(part(second, 'time-10:00')).toHaveCount(0);
      await expect(part(second, 'time-11:00')).toBeVisible();
      await expect(part(second, 'name').locator('input')).toHaveValue(lucia);
      await expect(part(second, 'phone').locator('input')).toHaveValue(phone);
      await expect(part(second, 'notes').locator('textarea')).toHaveValue('Pelo muy corto');
      const hers = await second.locator('body').innerText();
      expect([hers.includes(marta), hers.includes(number)]).toEqual([false, false]);
      await noHorizontalScroll(second, `the refused time at ${vp.label}`);
      await capture(second, `online-booking-time-taken-${vp.label}`);

      await part(first, 'cancel').click();
      await first.locator('[data-testid=ob-cancel-submit]').click();
      await expect(first.locator('[data-testid=ob-personal-cancelled]')).toContainText('Esta reserva está cancelada.');
      await expect(part(first, 'status')).toContainText(number);
      await expect(part(first, 'booked')).toHaveCount(0);
      await expect(part(first, 'cancel')).toHaveCount(0);
      await noHorizontalScroll(first, `the cancelled booking at ${vp.label}`);
      await capture(first, `online-booking-cancelled-after-booking-${vp.label}`);

      await pickDay(second, part(second, 'day'), day);
      await part(second, 'time-10:00').click();
      await part(second, 'book').click();
      await expect(part(second, 'booked')).toContainText('Reserva APT-');
    } finally {
      await first.context().close();
      await second.context().close();
      await owner.close();
    }
  });
});
