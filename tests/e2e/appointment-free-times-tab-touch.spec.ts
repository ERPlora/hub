// flow: APPOINTMENT-F01, APPOINTMENT-F02 — on a tablet held upright, a tap on a span's tab of «New appointment» only
// opens that span: the click the browser makes after the finger lifts lands on the tab, not on a free time the new tab
// puts under the finger as the window grows. Chrome with touch emulated, against hub `a`; everything is named
// «E2E Tab touch …» and removed before and after.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { aMonday, salonCleanUp } from './appointment-helpers';
import { pickDay } from './date-time-fields';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { pick, post } from './service-helpers';
import { A } from './stack';
import { clicksOfATap, watchClicks } from './touch-clicks';

const TAG = 'E2E Tab touch';
const RUN = Date.now().toString(36);
const DAY = aMonday();
const TABLET_UPRIGHT = { width: 820, height: 1180 };

interface Cast {
  service: { id: string; name: string };
  member: { id: string; full_name: string };
}

/** A cut of half an hour that a professional performs, and `DAY` open in a short morning and a long afternoon: the
 *  afternoon's tab holds more free times than the morning's, so opening it makes the window taller. */
async function cast(context: BrowserContext): Promise<Cast> {
  const service = await post<Cast['service']>(context, '/service/services', {
    name: `${TAG} Cut ${RUN}`,
    price: 2000,
    duration_minutes: 30,
    tax_category_key: 'service.generic',
  });
  const member = await post<Cast['member']>(context, '/staff/members', { first_name: `${TAG} Pablo ${RUN}`, last_name: 'Serrano' });
  await post(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id }, 200);
  await post(context, '/schedule/special_days', {
    date: DAY,
    name: `${TAG} Open ${RUN}`,
    is_closed: false,
    intervals: [
      { open_time: '10:00', close_time: '11:30' },
      { open_time: '16:00', close_time: '20:00' },
    ],
  });
  return { service, member };
}

function cleanUp(): void {
  psql(salonCleanUp(TAG).join('; '));
}
test.beforeAll(cleanUp);
test.afterAll(cleanUp);

/** Made by the first test that needs it. */
let who: Cast | undefined;

const form = (page: Page): Locator => page.locator('ion-modal[data-testid=appointment-form]');
const tabs = (page: Page): Locator => form(page).locator('[data-testid=appointment-slots-window]');
const times = (page: Page): Locator => form(page).locator('[data-testid=appointment-slots-time]');
const time = (page: Page, said: RegExp): Locator => times(page).filter({ hasText: said });
const pressedTimes = (page: Page): Locator => times(page).and(page.locator('[aria-pressed=true]'));
const chosenSpan = (page: Page): Locator => form(page).locator('[data-testid=appointment-form-chosen-span]');

/** The owner on a touch screen the size of a tablet held upright, in «New appointment» with the cut, the professional
 *  and `DAY` chosen (the morning's tab open), and the page's clicks watched; the context closed however `run` ends. */
async function withTheFreeTimes(browser: Browser, run: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ baseURL: A, viewport: TABLET_UPRIGHT, hasTouch: true, locale: 'en-US' });
  const page = await context.newPage();
  try {
    await login(page, A, '/appointment/agenda');
    who ??= await cast(context);
    await shown(page).locator('[data-testid=appointment-list-add]').click();
    await expect(form(page)).toBeVisible();
    await pick(page, 'appointment-form-service-add', RUN, who.service.name);
    await pick(page, 'appointment-form-staff', RUN, who.member.full_name);
    await pickDay(page, form(page).locator('[data-testid=appointment-form-day]'), DAY);
    await expect(tabs(page)).toHaveCount(2);
    await expect(tabs(page).first()).toHaveClass(/segment-button-checked/);
    await expect(time(page, /^10:00\sAM$/)).toBeVisible();
    await watchClicks(page);
    await run(page);
  } finally {
    await context.close();
  }
}

test('APPOINTMENT-F02 at 820x1180: tapping the afternoon tab with a finger opens it and chooses no time', async ({ browser }) => {
  await withTheFreeTimes(browser, async (page) => {
    expect(await clicksOfATap(page, tabs(page).nth(1))).toEqual(['appointment-slots-window']);
    await expect(tabs(page).nth(1)).toHaveClass(/segment-button-checked/);
    await expect(time(page, /^4:00\sPM$/)).toBeVisible();
    await expect(pressedTimes(page)).toHaveCount(0);
    await expect(chosenSpan(page)).toHaveCount(0);
  });
});

test('APPOINTMENT-F01 at 820x1180: the time chosen stays chosen while a finger goes to the afternoon tab and back', async ({ browser }) => {
  await withTheFreeTimes(browser, async (page) => {
    const chosen = '10:15 AM – 10:45 AM · 30 min';
    expect(await clicksOfATap(page, time(page, /^10:15\sAM$/))).toEqual(['appointment-slots-time']);
    await expect(time(page, /^10:15\sAM$/)).toHaveAttribute('aria-pressed', 'true');
    await expect(chosenSpan(page)).toHaveText(chosen);

    expect(await clicksOfATap(page, tabs(page).nth(1))).toEqual(['appointment-slots-window']);
    await expect(tabs(page).nth(1)).toHaveClass(/segment-button-checked/);
    await expect(pressedTimes(page)).toHaveCount(0);
    await expect(chosenSpan(page)).toHaveText(chosen);

    expect(await clicksOfATap(page, tabs(page).first())).toEqual(['appointment-slots-window']);
    await expect(tabs(page).first()).toHaveClass(/segment-button-checked/);
    await expect(time(page, /^10:15\sAM$/)).toHaveAttribute('aria-pressed', 'true');
    await expect(chosenSpan(page)).toHaveText(chosen);
  });
});
