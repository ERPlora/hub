// The first tap on a date or a time field opens its calendar or its wheel, also where the on-screen keyboard would
// cover the field. With a finger, Ionic took the field for one typed in: it moved the page to leave room for a keyboard
// that never opens and let go of the tap, so the field was only marked and had to be tapped again. Seen on the public
// booking page, on a phone and on an upright tablet; the field is the same in every form.
// flow: ONLINE_BOOKING-F01 WEBSITE-F01
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { aMonday } from './appointment-helpers';
import { capture } from './captures';
import { cutInPicker } from './date-time-fields';
import { api } from './hub-api';
import { login } from './login';
import { cast, keepTheBusiness } from './online-booking-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';
import { settled } from './still';
import { openSection, setToggle, type Site, siteAsFound } from './website-helpers';

const TAG = 'E2E FT';
const RUN = Date.now().toString(36);
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
/** The room Ionic keeps for an on-screen keyboard it cannot measure, and the margin it adds. */
const KEYBOARD = 290 + 50;
keepTheBusiness(TAG);

const SIZES = [
  { label: 'phone', width: 375, height: 667 },
  { label: 'tablet', width: 820, height: 1180 },
] as const;
type Size = (typeof SIZES)[number];

/** Services enough for the day to come after them low on the screen, as in a hairdresser's with its list of prices. */
const MORE_SERVICES = 9;

const byFinger = (browser: Browser, size: Size, headers: Record<string, string> = {}): Promise<BrowserContext> =>
  browser.newContext({
    viewport: { width: size.width, height: size.height },
    hasTouch: true,
    isMobile: true,
    userAgent: ANDROID,
    locale: 'es-ES',
    extraHTTPHeaders: headers,
  });

const top = async (field: Locator): Promise<number> => (await field.boundingBox())!.y;

/** Puts `field` where the keyboard would cover it, taps it once and gives its picker, with the field where it was. */
async function opensAtTheFirstTap(page: Page, field: Locator, presentation: 'date' | 'time'): Promise<Locator> {
  await expect(field.locator('input')).toBeVisible();
  await field.evaluate((el) => el.scrollIntoView({ block: 'end' }));
  await settled(page);
  const before = await field.boundingBox();
  const { height } = page.viewportSize()!;
  expect(before!.y + before!.height, 'the field is where the keyboard would cover it').toBeGreaterThan(height - KEYBOARD);

  await field.tap();
  const picker = page.locator(`ion-popover.ep-picker-field__popover--${presentation}:not(.overlay-hidden) ion-datetime`);
  await expect(picker, 'the first tap opens it').toHaveClass(/datetime-ready/);
  expect(await cutInPicker(picker)).toEqual([]);
  expect(Math.abs((await top(field)) - before!.y), 'the page stays where it was').toBeLessThanOrEqual(1);
  return picker;
}

SIZES.forEach((size, n) => {
  test(`the first tap on the day of the booking page opens its calendar at ${size.label}`, async ({ browser }) => {
    const { context: owner } = await ownerPage(browser, '/online_booking/bookings');
    try {
      const name = `${TAG} ${size.label} ${RUN}`;
      const who = await cast(owner, name, aMonday(n));
      for (let i = 1; i <= MORE_SERVICES; i++) {
        const more = { name: `${name} Peinado ${i}`, price: 2000, duration_minutes: 30, tax_category_key: 'service.generic' };
        const { id } = await post<{ id: string }>(owner, '/service/services', more);
        await post(owner, '/service/assignments/assign', { service_id: id, member_id: who.member.id }, 200);
      }
      const context = await byFinger(browser, size, { 'X-Forwarded-For': `10.${n + 31}.${Math.floor(Math.random() * 250)}.1` });
      try {
        const page = await context.newPage();
        await page.goto(`${A}/p/a/book`);
        await page.locator(`[data-testid=ob-preview-service-${who.service.id}]`).tap();
        const field = page.locator('[data-testid=ob-preview-day]');
        const picker = await opensAtTheFirstTap(page, field, 'date');
        await capture(page, `date-field-first-tap-${size.label}`);
        await picker.locator('#cancel-button').tap();
        await expect(picker).toBeHidden();
        await expect(field.locator('input')).toHaveValue('');
      } finally {
        await context.close();
      }
    } finally {
      await owner.close();
    }
  });

  test(`the first tap on an opening hour of Website opens its wheel at ${size.label}`, async ({ browser }) => {
    const { context: owner } = await ownerPage(browser, '/website');
    const turnedOn: string[] = [];
    await turnOnMissing(owner, A, ['website'], turnedOn);
    const found = await api<Site>(owner, A, 'GET', '/website/site');
    expect(found.status).toBe(200);
    const context = await byFinger(browser, size);
    try {
      const page = await context.newPage();
      await login(page, A, '/website');
      await openSection(page, 'contact');
      await setToggle(page, 'website-show-hours', true);
      const field = page.locator('[data-testid^="website-hours-"][data-testid$="-closes"]').last();
      const picker = await opensAtTheFirstTap(page, field, 'time');
      await capture(page, `time-field-first-tap-${size.label}`);
      await picker.locator('#cancel-button').tap();
      await expect(picker).toBeHidden();
    } finally {
      await context.close();
      // The editor saves its draft by itself.
      await siteAsFound(owner, found.data);
      await turnOffTurnedOn(owner, A, turnedOn);
      await owner.close();
    }
  });
});
