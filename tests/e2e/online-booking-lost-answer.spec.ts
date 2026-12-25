// flow: ONLINE_BOOKING-F01
// The business's booking page in a Spanish browser without a session, the answer of «Reservar» lost on its way after
// the server booked (hub#4538: a phone whose coverage comes and goes, «Sin preferencia» of professional). The page says
// that it could not confirm the booking, and «Reservar» again shows the booking already made: the diary has one
// appointment for her, not one with each professional. The notice is captured at the fleet's three sizes. Everything is
// named «E2E LB …» and removed before and after.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { aMonday } from './appointment-helpers';
import { loseTheAnswer } from './lost-answer';
import { cast, fillTheBookingPage, keepTheBusiness } from './online-booking-helpers';
import { FLEET_SIZES } from './page-on-view';
import { psql } from './psql';
import { ownerPage, settled } from './service-helpers';

const TAG = 'E2E LB';
const named = (label: string): string => `${TAG} ${label} ${Date.now().toString(36)}`;
keepTheBusiness(TAG);

test('ONLINE_BOOKING-F01: «Reservar» after a lost answer leaves her one appointment', async ({ browser }) => {
  const { context: owner } = await ownerPage(browser, '/online_booking/bookings');
  const visitor = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'es-ES',
    extraHTTPHeaders: { 'X-Forwarded-For': `10.9.${Math.floor(Math.random() * 250)}.1` },
  });
  const page = await visitor.newPage();
  try {
    const day = aMonday(3);
    const who = await cast(owner, named('Salon'), day);
    const marta = named('Marta');
    await fillTheBookingPage(page, who, day, marta);
    const book = page.locator('[data-testid=ob-preview-book]');
    const said = await loseTheAnswer(page, '/online_booking.public.book');
    await book.click();
    const notice = page.locator('[data-testid=ob-preview-form-error]');
    await expect(notice).toHaveText('No hemos podido confirmar si tu reserva se hizo. Si vuelves a reservar no se duplicará.');
    expect(said().status).toBe(200);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await notice.scrollIntoViewIfNeeded();
      await expect(notice).toBeInViewport();
      await capture(page, `online-booking-lost-answer-${size.width}x${size.height}`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    await book.click();
    const booked = page.locator('[data-testid=ob-preview-booked]');
    await expect(booked).toContainText('Reserva APT-');
    const number = ((await booked.textContent()) ?? '').match(/APT-\d{8}-\d{4}/)![0];
    expect(psql(`select count(*) from appointment_appointment where customer_name = '${marta}'`)).toBe('1');
    expect(psql(`select number from appointment_appointment where customer_name = '${marta}'`)).toBe(number);
    // Her link opens the booking she was given.
    await page.locator('[data-testid=ob-preview-view]').click();
    await expect(page.locator('[data-testid=ob-preview-status]')).toBeVisible();
  } finally {
    await visitor.close();
    await owner.close();
  }
});
