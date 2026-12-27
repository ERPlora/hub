// flow: EXPENSE-F04, INVOICE-F21, BASE-F132
// Android's on-screen keyboard over two kinds of page: the review of an expense, which takes the height of the screen and
// scrolls inside, in the form's own panel, and the issuer's data, which scrolls whole over the tab bar. Every box stays in
// view over the keyboard while the person types in it, and once the keyboard goes the page takes the whole screen again,
// although the box keeps the cursor: on Android, closing the keyboard does not take it away. In the Android app the
// keyboard shrinks the window; in Chrome it covers it and shrinks only the part in view (the stand-in of ios-keyboard.ts).
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { expenseToReview, forgetExpenses } from './expense-helpers';
import { keyboardDown, keyboardUp, placeOf, withIphoneKeyboard } from './ios-keyboard';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { signInOwner } from './reports-local-auth';
import { A } from './stack';
import { settled } from './still';

const KEY = `android-keyboard-${Date.now()}`;
/** The shell makes room for the keyboard on a phone or a tablet, which it tells by the user agent and the finger. */
const ANDROID =
  'Mozilla/5.0 (Linux; Android 16; TB361FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const SIZES = [
  { label: 'tablet-sideways', viewport: { width: 1280, height: 761 }, keyboard: 368 },
  { label: 'tablet-upright', viewport: { width: 820, height: 1180 }, keyboard: 368 },
  { label: 'phone', viewport: { width: 375, height: 667 }, keyboard: 300 },
] as const;
type Size = (typeof SIZES)[number];
const BOXES = ['supplier', 'number', 'withholding-rate', 'withholding-amount', 'total'];

/** The keyboard of each way in: the app's shrinks the window, Chrome's covers it. */
const WAYS = {
  app: {
    up: (page: Page, size: Size) => page.setViewportSize({ width: size.viewport.width, height: size.viewport.height - size.keyboard }),
    down: (page: Page, size: Size) => page.setViewportSize(size.viewport),
  },
  chrome: {
    up: (page: Page, size: Size) => keyboardUp(page, size.keyboard),
    down: (page: Page) => keyboardDown(page),
  },
} as const;

let id = '';
test.describe.configure({ timeout: 120_000 });
appsOnForTheFile(['invoice', 'expense']);
test.beforeAll(() => {
  id = expenseToReview(KEY, 'invoice', `Kiosco ${KEY}`);
});
test.afterAll(() => forgetExpenses([KEY]));

async function opened(browser: Browser, size: Size, way: keyof typeof WAYS, path: string): Promise<Page> {
  const context = await browser.newContext({ viewport: size.viewport, hasTouch: true, userAgent: ANDROID, locale: 'es-ES' });
  if (way === 'chrome') await withIphoneKeyboard(context);
  await signInOwner(context, 'es');
  const page = await context.newPage();
  await page.goto(`${A}${path}`);
  await saveSessionForTheSweep(context);
  return page;
}

async function review(browser: Browser, size: Size, way: keyof typeof WAYS): Promise<Page> {
  const page = await opened(browser, size, way, `/expense/expenses/${id}`);
  await expect(shown(page).getByTestId('expense-form')).toBeVisible();
  // An invoice with three VAT rates: its last boxes stand low on a tablet held upright too, where the keyboard comes up.
  for (let n = 0; n < 3; n++) {
    await shown(page).getByTestId('expense-vat-add').click();
    await afterADoubleTap(page);
  }
  await settled(page);
  return page;
}

/** Where the review's two panels end on the screen. */
const footOf = (page: Page): Promise<number> =>
  shown(page)
    .locator('.expense-review')
    .evaluate((el) => Math.round(el.getBoundingClientRect().bottom));

async function expectInView(box: Locator, name: string): Promise<void> {
  await expect(box, `${name} has the cursor`).toBeFocused();
  const place = await placeOf(box);
  expect(place.top, `${name} is not above the screen`).toBeGreaterThanOrEqual(0);
  expect(place.bottom, `${name} ends over the keyboard`).toBeLessThanOrEqual(place.inView);
  expect(place.reached, `${name} is not under anything (a finger there lands on ${place.hit})`).toBe(true);
}

/** A finger on `box`, the keyboard up and down again: the box is in view all along, and keeps the cursor. `shot` names the
 *  capture taken while the keyboard is up. */
async function typedOverTheKeyboard(page: Page, way: keyof typeof WAYS, size: Size, box: Locator, name: string, shot?: string): Promise<void> {
  await box.scrollIntoViewIfNeeded();
  await afterADoubleTap(page);
  await box.tap();
  await WAYS[way].up(page, size);
  await settled(page);
  await expectInView(box, name);
  if (shot) await capture(page, `${shot}-android-keyboard-${way}-${size.label}-up`);
  await WAYS[way].down(page, size);
  await settled(page);
  await expectInView(box, `${name}, the keyboard gone`);
}

for (const way of ['app', 'chrome'] as const) {
  for (const size of SIZES) {
    test(`EXPENSE-F04 in the ${way} at ${size.label}: the box typed in is over the keyboard, and the screen is whole once it goes`, async ({ browser }) => {
      const page = await review(browser, size, way);
      const whole = await footOf(page);
      for (const name of BOXES) {
        const box = shown(page).locator(`[data-testid="expense-form-${name}"] input`);
        await typedOverTheKeyboard(page, way, size, box, name, name === 'total' ? 'expense' : undefined);
        if (size.label !== 'phone') expect(await footOf(page), `the panels take the whole screen again after ${name}`).toBe(whole);
      }
      await capture(page, `expense-android-keyboard-${way}-${size.label}-gone`);
      await page.context().close();
    });

    test(`INVOICE-F21 in the ${way} at ${size.label}: the box typed in is over the keyboard and the tab bar`, async ({ browser }) => {
      const page = await opened(browser, size, way, '/invoice/issuer');
      const boxes = shown(page).locator('.invoice-issuer__form ion-input input');
      await expect(boxes.first()).toBeVisible();
      await settled(page);
      const many = await boxes.count();
      expect(many, 'boxes to type in').toBeGreaterThan(4);
      for (let n = 0; n < many; n++) {
        await typedOverTheKeyboard(page, way, size, boxes.nth(n), `box ${n + 1} of ${many}`, n === many - 1 ? 'issuer' : undefined);
      }
      await page.context().close();
    });
  }
}
