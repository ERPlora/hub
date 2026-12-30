// On a tablet, «By professional» moves an appointment with the finger once it has been held still a moment, as the
// mouse does: to another time in the day, to another day in the week; its grip, held the same way, stretches it without
// scrolling the agenda. A quick swipe that starts on an appointment still scrolls the agenda and moves nothing, and after
// a drag the next tap on the appointment opens it. Chrome with touch emulated, the finger through DevTools
// (`Input.dispatchTouchEvent`), against hub `a`.
// flow: APPOINTMENT-F04, APPOINTMENT-F27
import { type CDPSession, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { aMonday, bookACut, cleanSalonAndCards, openForACut } from './appointment-helpers';
import { pickDay } from './date-time-fields';
import { post } from './service-helpers';
import { toastWithId } from './toast-helpers';

const TAG = 'E2E Finger';
const DAY = aMonday(4);
const NEXT_DAY = new Date(Date.parse(`${DAY}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
const HOLD_MS = 700;

test.beforeAll(() => cleanSalonAndCards(TAG));
test.afterAll(() => cleanSalonAndCards(TAG));

interface Point {
  x: number;
  y: number;
}

const where = (id: string): string =>
  psql(`select to_char(start at time zone 'Europe/Madrid', 'YYYY-MM-DD HH24:MI') from appointment_appointment where id = '${id}'`);
const minutes = (id: string): string => psql(`select duration_minutes from appointment_appointment where id = '${id}'`);

async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Point): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
}

/** A finger on `from`, still for `holdMs`, slid to `to` in ten steps and lifted. */
async function slide(cdp: CDPSession, from: Point, to: Point & { holdMs: number }): Promise<void> {
  await touch(cdp, 'touchStart', from);
  if (to.holdMs) await new Promise((resolve) => setTimeout(resolve, to.holdMs));
  for (let step = 1; step <= 10; step++) {
    await touch(cdp, 'touchMove', { x: from.x + ((to.x - from.x) * step) / 10, y: from.y + ((to.y - from.y) * step) / 10 });
  }
  await touch(cdp, 'touchEnd');
}

async function middleOf(locator: Locator): Promise<Point> {
  const box = (await locator.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

/** Waits until the agenda stops gliding after a swipe: a finger that lands while it glides only stops it, and Chrome
 *  lets nothing hold that touch (its events cannot be cancelled), as on a phone. */
async function stillAfterSwipe(scroller: Locator): Promise<void> {
  let last = -1;
  const still = async (): Promise<boolean> => {
    const now = await scroller.evaluate((element) => element.scrollTop);
    const same = now === last;
    last = now;
    return same;
  };
  await expect.poll(still, { intervals: [250], message: 'the agenda kept gliding after the swipe' }).toBe(true);
}

/** The appointment in the middle of the screen, so that a finger has room on both sides. */
async function centred(page: Page, block: Locator): Promise<Point> {
  await block.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'center' }));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const box = (await block.boundingBox())!;
  return { x: box.x + 10, y: box.y + box.height / 2 };
}

test('APPOINTMENT-F04 — on a tablet, a held appointment drags with the finger; a quick swipe still scrolls the agenda', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 1280, height: 800 }, hasTouch: true, locale: 'en-US' });
  const page = await context.newPage();
  try {
    await login(page, A, '/appointment/agenda');
    const { service, member } = await openForACut(context, TAG, DAY);
    await post(context, '/schedule/special_days', {
      date: NEXT_DAY,
      name: `${TAG} Abierto mañana`,
      is_closed: false,
      intervals: [{ open_time: '09:00', close_time: '18:00' }],
    });
    const booked = await bookACut(context, { tag: TAG, day: DAY, service, member });
    const cdp = await context.newCDPSession(page);
    const moves: string[] = [];
    page.on('request', (request) => {
      if (request.method() !== 'GET' && request.url().includes('/appointment/')) moves.push(request.url());
    });

    const view = shown(page);
    await pickDay(page, view.locator('[data-testid=appointment-toolbar-calendar]'), DAY);
    await view.locator('[data-testid=appointment-toolbar-view-staff]').tap();
    const lane = view.locator(`[data-testid=appointment-grid-lane][data-lane="${member.id}"]`);
    const block = lane.locator(`[data-testid=appointment-grid-appointment][data-id="${booked.id}"]`);
    await expect(block).toBeVisible();
    const scroller = view.locator('[data-testid=appointment-grid-scroller]');
    const hour = (await view.locator('[data-testid=appointment-grid-hour]').first().boundingBox())!.height;

    // A quick swipe up from the appointment, without holding it, scrolls the agenda and moves nothing.
    let start = await centred(page, block);
    const before = await scroller.evaluate((element) => element.scrollTop);
    await slide(cdp, start, { x: start.x, y: start.y - 2 * hour, holdMs: 0 });
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop), { message: 'the swipe did not scroll the agenda' }).toBeGreaterThan(before + hour / 2);
    expect(moves, 'a quick swipe moved the appointment').toEqual([]);
    expect(where(booked.id)).toBe(`${DAY} 10:00`);

    // Held still a moment, once the agenda stops gliding, the finger drags it one hour down, an hour later.
    await stillAfterSwipe(scroller);
    start = await centred(page, block);
    await slide(cdp, start, { x: start.x, y: start.y + hour, holdMs: HOLD_MS });
    await expect.poll(() => where(booked.id), { message: 'the held appointment did not move with the finger' }).toBe(`${DAY} 11:00`);
    await expect(toastWithId(page, 'appointment-agenda-outcome')).toContainText('Appointment moved.');
    await capture(page, 'appointment-grid-finger-moved');

    // The browser sends no click after a finger drag: the next tap on the appointment opens it.
    await block.tap();
    const form = page.locator('ion-modal[data-testid=appointment-form]');
    await expect(form, 'the tap after the drag did not open the appointment').toBeVisible();
    await form.locator('[data-testid=appointment-form-cancel]').tap();
    await expect(form).toBeHidden();

    // Its grip, held still a moment, stretches it half an hour with the finger, and the agenda stays where it was.
    await expect(block).toHaveAttribute('title', /^11:00\s?AM/);
    await centred(page, block);
    const top = await scroller.evaluate((element) => element.scrollTop);
    const grip = await middleOf(block.locator('[data-testid=appointment-grid-resize]'));
    await slide(cdp, grip, { x: grip.x, y: grip.y + hour / 2, holdMs: HOLD_MS });
    await expect.poll(() => minutes(booked.id), { message: 'the held grip did not stretch the appointment' }).toBe('60');
    await expect(toastWithId(page, 'appointment-agenda-outcome')).toContainText('Duration changed.');
    expect(await scroller.evaluate((element) => element.scrollTop), 'the agenda scrolled under the grip').toBe(top);
    expect(where(booked.id)).toBe(`${DAY} 11:00`);

    // The week board: held, the finger takes it to the next day, keeping its time.
    await view.locator('[data-testid=appointment-toolbar-span-week]').tap();
    const chip = view.locator(`[data-testid=appointment-week-chip][data-id="${booked.id}"]`);
    const target = view.locator(`[data-testid=appointment-week-cell][data-lane="${member.id}"][data-day="${NEXT_DAY}"]`);
    await expect(chip).toBeVisible();
    await slide(cdp, await middleOf(chip), { ...(await middleOf(target)), holdMs: HOLD_MS });
    await expect.poll(() => where(booked.id), { message: 'the held chip did not move to the next day' }).toBe(`${NEXT_DAY} 11:00`);
    await expect(target.locator(`[data-testid=appointment-week-chip][data-id="${booked.id}"]`)).toBeVisible();
  } finally {
    await context.close();
  }
});
