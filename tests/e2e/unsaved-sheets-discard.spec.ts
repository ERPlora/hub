// flow: SALE-F20, ATTENDANCE-F08, BASE-F05 · hub#3933 — two windows closed without asking and lost what was in them:
// the till's «Void «<item>»» with a reason typed, and «Correct working day» of an open day with only the day or only
// the time of its clock-out picked. With that in them, Android's Back, the «×», a tap outside, Escape and «Cancel» ask
// «Discard changes?»; «Keep editing» keeps it, «Discard changes» closes the window with nothing done, and opened again
// it is as it was and closes at once. In the three sizes. What the file makes goes away after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { removeTagged } from './attendance-helpers';
import { capture } from './captures';
import { dayAsShown, pickDay, pickTime, timeAsShown } from './date-time-fields';
import { api } from './hub-api';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanTill, dishForTheTill, openTillCart, stamp } from './sale-helpers';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { insideTheApp, pressBack } from './system-back-helpers';
import { askedQuestion, discardChanges, noQuestion, type Way, waysOut } from './unsaved-back-helpers';

interface Check {
  id: string;
  lines: { id: string }[];
}

type Day = { id: string; clock_in_at: string; clock_out_at: string | null };

const RUN = stamp();
const TAG = 'E2EUnsaved';
const turnedOn: string[] = [];
let check: Check;
let day: Day;

async function posts<T>(context: BrowserContext, path: string, body: Record<string, unknown>, status: number): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBe(status);
  return answer.data;
}

test.beforeAll(async ({ browser }) => {
  removeTagged(TAG);
  const dish = await dishForTheTill(browser, 'Unsaved', RUN);
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/sale/pos');
  await turnOnMissing(context, A, ['kitchen', 'staff', 'attendance'], turnedOn);
  check = await posts<Check>(context, '/sale/orders', { label: `e2e unsaved ${RUN}`, lines: [{ product_id: dish.id }] }, 201);
  await posts(context, '/kitchen/tickets/send', { order_id: check.id }, 201);
  const member = await posts<{ id: string }>(context, '/staff/members', { first_name: `${TAG}${RUN}`, last_name: 'Clock' }, 201);
  day = await posts<Day>(context, '/attendance/clock_in', { member_id: member.id }, 200);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  removeTagged(TAG);
  cleanTill();
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** Every way out of `window` with something in it asks; «Keep editing» leaves it open and `kept` still holds. The
 *  question after the first way out is captured as `<shots>-<size>`. */
async function everyWayOutAsks(page: Page, window: Locator, testid: string, kept: () => Promise<void>, shots: string): Promise<void> {
  const ways: Way[] = [['Back', (_f, p) => pressBack(p)], ...(await waysOut(window, testid))];
  for (const [way, leave] of ways) {
    const asked = await askedQuestion(page, () => leave(window, page), way);
    await expect(window, way).toBeVisible();
    if (way === 'Back') await capture(page, shots);
    await asked.locator('.ep-form-modal__cancel').click();
    await expect(asked, way).toBeHidden();
    await expect(window, way).toBeVisible();
    await kept();
  }
}

/** The day `iso` falls on, on the business's clock (`YYYY-MM-DD`). */
function businessDay(iso: string): string {
  const zone = psql("select timezone from base_hub where slug = 'a'") || 'Europe/Madrid';
  return new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}

test('SALE-F20: a reason typed in «Void «<item>»» asks before the sheet closes, and the dish stays on the check', async ({ page }) => {
  await login(page, A);
  await insideTheApp(page);
  const sheet = page.locator('ion-modal[data-testid=pos-void]');
  const reason = sheet.locator('[data-testid=pos-void-reason]');
  const pressVoid = async () => {
    await shown(page).locator(`[data-testid=pos-line-${check.lines[0].id}-void]`).click();
    await expect(sheet).toHaveClass(/show-modal/);
  };
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.evaluate(() => localStorage.removeItem('erplora.sale.pos.currentCheck'));
    await page.goto(`${A}/sale/pos?order=${check.id}`);
    await openTillCart(page);
    await pressVoid();
    await reason.fill('Burnt');
    await everyWayOutAsks(page, sheet, 'pos-void', () => expect(reason).toHaveValue('Burnt'), `unsaved-sheets-void-${size.label}`);
    await discardChanges(page, () => sheet.locator('[data-testid=pos-void-close]').click());
    await expect(sheet).toBeHidden();

    await pressVoid();
    await expect(reason).toHaveValue('');
    await sheet.locator('[data-testid=pos-void-close]').click();
    await expect(sheet).toBeHidden();
    await noQuestion(page);
  }
  const kept = await api<Check>(page.context(), A, 'GET', `/sale/orders/detail?order_id=${check.id}`);
  expect(kept.data.lines.map((line) => line.id)).toEqual([check.lines[0].id]);
});

test('ATTENDANCE-F08: only the day or only the time of the clock-out of an open day asks before «Correct working day» closes', async ({ page }) => {
  await login(page, A);
  await insideTheApp(page);
  await page.goto('/attendance/records');
  const dialog = page.locator('ion-modal[data-testid=attendance-correct]');
  const date = dialog.locator('[data-testid=attendance-correct-clock_out-date]');
  const time = dialog.locator('[data-testid=attendance-correct-clock_out-time]');
  const open = async () => {
    await rowAction(page, 'attendance-records', day.id, 'correct');
    await expect(dialog).toHaveClass(/show-modal/);
  };
  const today = businessDay(day.clock_in_at);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await open();
    await pickDay(page, date, today);
    await everyWayOutAsks(page, dialog, 'attendance-correct', () => expect(date.locator('input')).toHaveValue(dayAsShown(today)), `unsaved-sheets-correct-${size.label}`);
    await discardChanges(page, () => dialog.locator('[data-testid=attendance-correct-close]').click());
    await expect(dialog).toBeHidden();

    await open();
    await expect(date.locator('input')).toHaveValue('');
    await pickTime(page, time, '23:45');
    await expect(time.locator('input')).toHaveValue(timeAsShown('23:45'));
    await discardChanges(page, () => dialog.locator('[data-testid=attendance-correct-cancel]').click());
    await expect(dialog).toBeHidden();

    await open();
    await dialog.locator('[data-testid=attendance-correct-close]').click();
    await expect(dialog).toBeHidden();
    await noQuestion(page);
  }
  expect(psql(`select clock_out_at is null from attendance_record where id = '${day.id}'`)).toBe('t');
});
