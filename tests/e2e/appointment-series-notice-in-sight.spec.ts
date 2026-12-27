// flow: APPOINTMENT-F12, APPOINTMENT-F14 — the notice of the dates of a series that could not be booked is whole on
// screen above the bottom bar from the moment its window starts to close: creating a series, editing it in «Recurring»
// and changing one of its appointments in its panel, with one date left out or with many, with the page scrolled and
// with the on-screen keyboard up as it is saved. It rose over the window that was closing, up to the middle of the
// list, or stayed on the bottom bar until the window had gone.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { aMonday, cleanSalonAndCards, openForACut, openTheDay } from './appointment-helpers';
import { capture } from './captures';
import { pickCustomer } from './customer-helpers';
import { pickDay, pickTime } from './date-time-fields';
import { IPHONE, keyboardDown, keyboardUp, withIphoneKeyboard } from './ios-keyboard';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { pick, post, rowAction } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { expectInSight, shellUrl, toastWithId } from './toast-helpers';

const TAG = `e2e Apt Notice ${stamp()}`;
const plus = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const FIRST = aMonday();
/** The days after the first one of a daily series: all closed. */
const CLOSED = Array.from({ length: 11 }, (_, n) => plus(FIRST, n + 1));

/** Three Mondays open after the closed days. */
const OPEN = [aMonday(2), aMonday(3), aMonday(4)] as const;

const SIZES = [
  { label: '1280x800', width: 1280, height: 800, lang: 'es' },
  { label: '820x1180', width: 820, height: 1180, lang: 'en' },
  { label: '375x667', width: 375, height: 667, lang: 'es' },
  { label: '1440x900', width: 1440, height: 900, lang: 'en' },
] as const;
type Size = (typeof SIZES)[number];

const NOT_BOOKED = { es: /1 no se ha podido reservar/, en: /1 could not be booked/ };
const NOT_MOVED = { es: /1 no se ha podido mover y se queda a su hora/, en: /1 could not be moved/ };
const ELEVEN_NOT_BOOKED = { es: /11 no se han podido reservar/, en: /11 could not be booked/ };

let salon!: { service: { id: string; name: string }; member: { id: string; full_name: string }; customer: { id: string; name: string } };

async function signedIn(browser: Browser, size: Size, options: { userAgent?: string } = {}): Promise<{ context: BrowserContext; page: Page }> {
  const { width, height, lang } = size;
  const context = await browser.newContext({ baseURL: A, viewport: { width, height }, locale: lang === 'es' ? 'es-ES' : 'en-US', ...options });
  if (options.userAgent) await withIphoneKeyboard(context);
  const page = await context.newPage();
  await login(page, A, '/appointment/agenda');
  await context.addCookies([{ name: 'django_language', value: lang, domain: new URL(A).hostname, path: '/' }]);
  return { context, page };
}

/** A daily series of the first day alone, booked: what is edited then goes on to the closed days. */
async function dailySeries(context: BrowserContext, time: string, count = 1): Promise<string> {
  await post(context, '/appointment/recurring', {
    customer_id: salon.customer.id,
    services: [{ service_id: salon.service.id }],
    staff_id: salon.member.id,
    frequency: 'daily',
    start_date: FIRST,
    time,
    max_occurrences: count,
  });
  return psql(`select id from appointment_recurring where customer_id = '${salon.customer.id}' order by created_at desc limit 1`);
}

/** Where the bottom stack stands from its edge in each frame since the notice came, and as its window went. */
interface Trail {
  insets: string[];
  asTheWindowWent: string | null;
}

/** Follows the notice from now on. `slow`: the window takes that long to start closing, as on a tablet at work. */
async function followNotice(page: Page, window: Locator, slow: number): Promise<void> {
  await window.evaluate((dialog: HTMLIonModalElement, wait) => {
    const agrees = dialog.canDismiss;
    dialog.canDismiss = async (data, role) => {
      await new Promise((later) => setTimeout(later, wait));
      return typeof agrees === 'function' ? agrees(data, role) : (agrees ?? true);
    };
    const trail: Trail = { insets: [], asTheWindowWent: null };
    Object.assign(globalThis, { __trail: trail });
    const inset = (): string => document.querySelector<HTMLElement>('[data-testid="toast-stack"][data-position="bottom"]')!.style.paddingBottom;
    const frame = (): void => {
      const now = inset();
      if (document.querySelector('[data-toast-id="appointment-series-outcome"]') && trail.insets.at(-1) !== now) trail.insets.push(now);
      requestAnimationFrame(frame);
    };
    frame();
    dialog.addEventListener('didDismiss', () => (trail.asTheWindowWent = inset()), { once: true });
  }, slow);
}

/** The notice says `text`, whole and above the bottom bar. */
async function expectNoticeInSight(page: Page, text: RegExp, name: string): Promise<void> {
  const notice = toastWithId(page, 'appointment-series-outcome');
  await expect(notice).toContainText(text);
  await expect(page.locator('ion-modal:not(.overlay-hidden)')).toHaveCount(0);
  await untilStill(page);
  await expectInSight(notice);
  await capture(page, name);
  const pill = (await notice.boundingBox())!;
  const bar = (await shown(page).locator('ion-footer').boundingBox())!;
  expect(pill.y + pill.height, 'the foot of the notice, above the bottom bar').toBeLessThanOrEqual(bar.y);
}

/** The same, and it stood there and nowhere else since its window began to close. */
async function expectNoticeInPlace(page: Page, text: RegExp, name: string): Promise<void> {
  await expectNoticeInSight(page, text, name);
  const { trail, last } = await page.evaluate(() => ({
    trail: (globalThis as unknown as { __trail: Trail }).__trail,
    last: document.querySelector<HTMLElement>('[data-testid="toast-stack"][data-position="bottom"]')!.style.paddingBottom,
  }));
  expect(trail.insets.filter((each) => each !== ''), 'every place the notice stood at').toEqual([last]);
  expect(trail.asTheWindowWent, 'its place as the window went').toBe(last);
}

const seriesForm = (page: Page): Locator => page.locator('ion-modal[data-testid=series-form]');

/** The window of `series` open from «Recurring», with its number of appointments up to twelve and not saved yet. */
async function twelveInRecurring(page: Page, series: string): Promise<Locator> {
  await page.goto('/appointment/agenda');
  await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
  await rowAction(page, 'appointment-series', series, 'edit');
  const form = seriesForm(page);
  await form.locator('[data-testid=series-form-max_occurrences] input').fill('12');
  return form;
}

/** How far down what holds `el` is scrolled: the page, and any box of its own in it. */
const scrolledDown = (el: Locator): Promise<number> =>
  el.evaluate((from) => {
    let down = 0;
    for (let box: Element | null = from; box; box = box.parentElement) down += box.scrollTop;
    return down;
  });

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await signedIn(browser, SIZES[3]);
  try {
    const cut = await openForACut(context, TAG, FIRST);
    for (const day of OPEN) await openTheDay(context, TAG, day);
    for (const date of CLOSED) await post(context, '/schedule/special_days', { date, name: `${TAG} Cerrado`, is_closed: true, intervals: [] });
    const customer = await post<{ id: string; name: string }>(context, '/customer/customers', { name: `${TAG} Lucía`, phone: `6${String(Date.now()).slice(-8)}` });
    salon = { ...cut, customer };
  } finally {
    await context.close();
  }
});

test.beforeEach(() => {
  psql(`update appointment_appointment set deleted_at = now() where customer_id = '${salon.customer.id}'; update appointment_recurring set deleted_at = now() where customer_id = '${salon.customer.id}'`);
});
test.afterAll(() => cleanSalonAndCards(TAG));

for (const size of SIZES) {
  test(`APPOINTMENT-F12 at ${size.label} (${size.lang}): a new series with one date left out`, async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await signedIn(browser, size);
    try {
      await page.goto('/appointment/agenda');
      await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
      await shown(page).locator('[data-testid=appointment-series-add]').click();
      const form = seriesForm(page);
      await pickCustomer(page, form, salon.customer);
      await pick(page, 'series-form-service-add', TAG, salon.service.name);
      await pick(page, 'series-form-staff', TAG, salon.member.full_name);
      await pickDay(page, form.locator('[data-testid=series-form-start_date]'), FIRST);
      await pickTime(page, form.locator('[data-testid=series-form-time]'), '10:00');
      await form.locator('[data-testid=series-form-max_occurrences] input').fill('3');
      await followNotice(page, form, 60);
      await form.locator('[data-testid=series-form-submit]').click();
      await expectNoticeInPlace(page, NOT_BOOKED[size.lang], `APPOINTMENT-F12-notice-one-${size.label}`);
    } finally {
      await context.close();
    }
  });

  test(`APPOINTMENT-F14 at ${size.label} (${size.lang}): a series edited in «Recurring» with eleven dates left out`, async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await signedIn(browser, size);
    try {
      const form = await twelveInRecurring(page, await dailySeries(context, '11:00'));
      await followNotice(page, form, 0);
      await form.locator('[data-testid=series-form-submit]').click();
      await expectNoticeInPlace(page, ELEVEN_NOT_BOOKED[size.lang], `APPOINTMENT-F14-notice-many-${size.label}`);
    } finally {
      await context.close();
    }
  });

  test(`APPOINTMENT-F14 at ${size.label} (${size.lang}): an appointment of a series moved with the ones after it in its panel, the page scrolled`, async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await signedIn(browser, size);
    try {
      const booking = { customer_id: salon.customer.id, services: [{ service_id: salon.service.id }], staff_id: salon.member.id };
      await post(context, '/appointment/recurring', { ...booking, frequency: 'weekly', start_date: OPEN[0], time: '15:00', max_occurrences: 3 });
      await post(context, '/appointment/appointments', { ...booking, start: `${OPEN[2]}T12:00` });
      const [first] = psql(`select id from appointment_appointment where customer_id = '${salon.customer.id}' and recurring_id is not null and deleted_at is null order by start`).split('\n');
      await page.goto(`/appointment/agenda?view=staff&span=day&date=${OPEN[0]}`);
      const block = shown(page).locator(`[data-testid=appointment-grid-appointment][data-id="${first}"]`);
      await expect(block).toBeVisible();
      await block.scrollIntoViewIfNeeded();
      expect(await scrolledDown(block), 'the agenda scrolled down to the appointment').toBeGreaterThan(0);
      await block.click();
      const form = page.locator('ion-modal[data-testid=appointment-form]');
      await form.locator('[data-testid=appointment-slots-time]', { hasText: /^12:00(\s?PM)?$/ }).click();
      await followNotice(page, form, 60);
      await form.locator('[data-testid=appointment-form-submit]').click();
      await page.locator('[data-testid=appointment-scope-following]').click();
      await expectNoticeInPlace(page, NOT_MOVED[size.lang], `APPOINTMENT-F14-notice-panel-${size.label}`);
    } finally {
      await context.close();
    }
  });
}

for (const [size, when] of [
  [SIZES[0], 'as the window closes'],
  [SIZES[1], 'after the window has gone'],
  [SIZES[2], 'as the window closes'],
] as const) {
  test(`APPOINTMENT-F14 at ${size.label} (${size.lang}): saved with the on-screen keyboard up, which goes ${when}`, async ({ browser }) => {
    test.setTimeout(90_000);
    const { context, page } = await signedIn(browser, size, { userAgent: IPHONE });
    try {
      const form = await twelveInRecurring(page, await dailySeries(context, '13:00'));
      await keyboardUp(page, Math.round(size.height * 0.4));
      await untilStill(page);
      await form.locator('[data-testid=series-form-submit]').click();
      if (when === 'after the window has gone') await expect(form).toBeHidden();
      else await expect(toastWithId(page, 'appointment-series-outcome')).toBeAttached();
      await keyboardDown(page);
      await expectNoticeInSight(page, ELEVEN_NOT_BOOKED[size.lang], `APPOINTMENT-F14-notice-keyboard-${size.label}`);
    } finally {
      await context.close();
    }
  });
}

// Seen on a tablet: the window went and the notice stayed where the window had its buttons, in the middle of the list,
// and above the top edge of the screen once it was placed again. With the tablet upright the window is a card in the
// middle: the notice stood at the edge of the screen, and stayed there over the tabs of the page.
for (const size of [SIZES[0], SIZES[1]]) {
  test(`APPOINTMENT-F12 at ${size.label}: a window that goes without saying it closed leaves the notice whole above the bottom bar`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, size);
    try {
      await shown(page).locator('[data-testid=appointment-toolbar-view-series]').click();
      await shown(page).locator('[data-testid=appointment-series-add]').click();
      const form = seriesForm(page);
      await expect(form.locator('[data-testid=series-form-submit]')).toBeVisible();
      await untilStill(page);
      await page.evaluate(async (url) => {
        const ui = (await import(url)) as { toast: (options: object) => string };
        ui.toast({ id: 'appointment-series-outcome', message: '1 no se ha podido reservar', duration: 0 });
      }, await shellUrl(page));
      const notice = toastWithId(page, 'appointment-series-outcome');
      await expect(notice).toBeVisible();
      await untilStill(page);
      /** The room left between the foot of the notice and the bottom bar. */
      const room = async (): Promise<number> => {
        const pill = (await notice.boundingBox())!;
        return (await shown(page).locator('ion-footer').boundingBox())!.y - pill.y - pill.height;
      };
      const beside = async (): Promise<boolean> => ((each) => each >= 0 && each < 20)(await room());
      expect(await beside(), 'placed by the window while it is open').toBe(false);
      await form.evaluate((dialog) => dialog.remove());
      await expect.poll(beside, { message: 'the notice right above the bottom bar' }).toBe(true);
      await page.setViewportSize({ width: size.width, height: size.height - 20 });
      await untilStill(page);
      await expectInSight(notice);
      expect(await beside(), 'still there with the screen a little lower').toBe(true);
    } finally {
      await context.close();
    }
  });
}
