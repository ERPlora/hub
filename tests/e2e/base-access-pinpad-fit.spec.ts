// flow: BASE-F55 BASE-F57 BASE-F58
// hub#441: Access's PIN pad shows its four rows whole, the 0 and erase included, without scrolling, on a tablet in
// landscape (the Lenovo TB361FU of the QA: 1280×800 CSS, 776 under the native app's status bar, less in its browser),
// on a desk, a tablet in portrait and a low phone (Square's, Toast's and Lightspeed's passcode screens: the keypad is
// always whole). In Spanish, whose texts over the pad are the longest. The way in of the issue: the owner, with a PIN
// that has a 0, signs out of a shared device of hub `a` and lands on its PIN pad; at the tablet they erase a wrong
// digit and enter with the 0. A session that ended (`?notice=ended`, BASE-F58) or was taken by another device
// (`?notice=device_limit`, BASE-F57, the longest notice) puts its notice over the pad, which still fits. The owner's
// PIN exists only while this file runs (a PIN in hub `a` turns every browser's way in into the PIN pad:
// base-access.spec.ts), and goes with it (`afterAll`).
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { inRoboto } from './text-cut';
import { forgetPin, ownersTillWithPin, userMenu } from './access-door';

const KEY = 'FIX-HUB-441-PINPAD-LANDSCAPE';
/** The key the cut hid: the PIN has a 0. */
const OWNER_PIN = '2580';
/** The smallest key a finger hits without missing (Material's 48 dp touch target). */
const MIN_KEY = 48;
const SIZES = [
  /** The QA's tablet in landscape, in the native app (the status bar takes 24 of its 800). */
  { label: '1280x776', width: 1280, height: 776 },
  /** The same tablet's window in the installed app, as measured on the device with the session notice over the pad. */
  { label: '1280x761', width: 1280, height: 761 },
  /** The same tablet in its browser: the status bar, the tab strip and the address bar over the page. */
  { label: '1280x680', width: 1280, height: 680 },
  /** An iPad Air in landscape. */
  { label: '1180x820', width: 1180, height: 820 },
  /** A laptop's browser with its bars. */
  { label: '1366x657', width: 1366, height: 657 },
  /** The fleet's three: a desk, a tablet in portrait and a low phone (an iPhone SE). */
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
  /** An iPhone 13 mini with the Hub installed, as measured on it: 375 px wide, where the notice wraps the most. */
  { label: '375x762', width: 375, height: 762 },
  /** The same iPhone in Safari, under its address bar and its toolbar. */
  { label: '375x610', width: 375, height: 610 },
] as const;
/** Where the person enters in the end: the QA's tablet. */
const TABLET = SIZES[0];
/** A name that takes two lines over the pad on a phone. */
const TWO_LINES = 'María de los Ángeles Fernández-Villaverde Rodríguez';

/** The sizes of `SIZES` with these labels. */
function sizesOf(...labels: string[]): (typeof SIZES)[number][] {
  return SIZES.filter((size) => labels.includes(size.label));
}

test.describe.configure({ mode: 'serial' });

let till: { context: BrowserContext; page: Page };
let username = '';

/** The screen in hand scrolled back to its top: what a person sees when the door opens. */
async function toTop(page: Page): Promise<void> {
  await shown(page)
    .locator('ion-content')
    .first()
    .evaluate((content) => (content as unknown as { scrollToTop: (duration: number) => Promise<void> }).scrollToTop(0));
}

/** At `size`, unscrolled: the pad's first row and its last (the 0 and erase) inside the screen, and keys a finger hits. */
async function expectWholePad(page: Page, size: { label: string; width: number; height: number }): Promise<void> {
  await page.setViewportSize({ width: size.width, height: size.height });
  // In the tablets' font, not the machine's: another font wraps the notice over the pad in one line more or less.
  expect(await inRoboto(page), 'Roboto loaded').toBe(true);
  const pad = shown(page).getByTestId('pinpad');
  await expect(pad).toBeVisible();
  await untilStill(page);
  await toTop(page);
  for (const id of ['pinpad-key-1', 'pinpad-key-0', 'pinpad-erase']) {
    const key = await pad.getByTestId(id).boundingBox();
    expect(key, `${id} at ${size.label}`).not.toBeNull();
    expect(key!.y, `${id} below the screen's top at ${size.label}`).toBeGreaterThanOrEqual(0);
    expect(key!.y + key!.height, `${id} above the screen's bottom at ${size.label}, unscrolled`).toBeLessThanOrEqual(size.height + 0.5);
    expect(key!.x + key!.width, `${id} left of the screen's right at ${size.label}`).toBeLessThanOrEqual(size.width + 0.5);
    expect(Math.round(key!.height), `${id} a finger's size at ${size.label}`).toBeGreaterThanOrEqual(MIN_KEY);
  }
}

test.beforeAll(async ({ browser }) => {
  const owner = await ownersTillWithPin(browser, OWNER_PIN, { locale: 'es-ES' });
  till = { context: owner.context, page: owner.page };
  username = owner.username;
  // In Spanish (the Hub's language cookie, as the sign-in sets it): the longest texts over the pad.
  await till.context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
});

test.afterAll(async () => {
  forgetPin(username);
  // The till's device (its cookie), for a sweep of its Access (as base-approval.spec.ts saves the cashier's).
  if (process.env.E2E_SAVE_STORAGE_STATE) await till?.context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  await till?.context.close();
});

test('BASE-F55: signing out of the shared device leaves its PIN pad whole on screen at every size', async () => {
  const { page } = till;
  await userMenu(page, 'logout');
  await expect(page).toHaveURL(/\/login(\?|$)/);
  // One person with a PIN: the pad is already theirs.
  await expect(shown(page).getByTestId('pin-door-chosen')).toBeVisible();
  for (const size of SIZES) {
    await expectWholePad(page, size);
    // The whole door, down to its footer: nothing of it under the screen's edge.
    const footer = await shown(page).getByTestId('access-footer').boundingBox();
    expect(footer, `the footer at ${size.label}`).not.toBeNull();
    expect(footer!.y + footer!.height, `the footer above the screen's bottom at ${size.label}`).toBeLessThanOrEqual(size.height + 0.5);
    await capture(page, `${KEY}-${size.label}`);
  }
});

test('BASE-F55: at the tablet in landscape the owner erases a wrong digit and enters with a PIN that has a 0', async () => {
  const { page } = till;
  await expectWholePad(page, TABLET);
  const pad = shown(page).getByTestId('pinpad');
  const filled = pad.locator('[data-testid=pinpad-dot].is-filled');
  await pad.getByTestId('pinpad-key-9').click();
  await expect(filled).toHaveCount(1);
  await pad.getByTestId('pinpad-erase').click();
  await expect(filled).toHaveCount(0);
  for (const digit of OWNER_PIN) await pad.getByTestId(`pinpad-key-${digit}`).click();
  await expect(page).toHaveURL(`${A}/`);
});

test('BASE-F58: a session that ended says so over the pad, and the pad stays whole at the tablet in landscape and a low phone', async () => {
  const { page } = till;
  await userMenu(page, 'logout');
  await expect(page).toHaveURL(/\/login(\?|$)/);
  await page.goto(`${A}/login?notice=ended`);
  await expect(shown(page).getByTestId('access-notice')).toBeVisible();
  for (const size of sizesOf('1280x776', '1280x680', '1180x820', '1440x900', '375x667')) {
    await expectWholePad(page, size);
    await capture(page, `${KEY}-ended-${size.label}`);
  }
});

test('BASE-F57: a session taken by another device says so over the pad, and the pad stays whole at every size', async () => {
  const { page } = till;
  await page.goto(`${A}/login?notice=device_limit`);
  const notice = shown(page).getByTestId('access-notice');
  await expect(notice).toContainText('Sesión abierta en otro dispositivo');
  // In the browser it ends with «Mejorar plan»: the tallest it gets.
  await expect(notice.getByTestId('access-upgrade')).toBeVisible();
  for (const size of SIZES) {
    await expectWholePad(page, size);
    await capture(page, `${KEY}-device-limit-${size.label}`);
  }
});

test('BASE-F57: under the notice, a name of two lines leaves the pad whole on a phone and on the tablet in landscape', async () => {
  const { page } = till;
  const door = '**/api/access/door*';
  await page.route(door, async (route) => {
    const answer = await route.fetch();
    const read = (await answer.json()) as { people: Array<{ name: string }> };
    await route.fulfill({ response: answer, json: { ...read, people: read.people.map((person) => ({ ...person, name: TWO_LINES })) } });
  });
  try {
    await page.goto(`${A}/login?notice=device_limit`);
    await expect(shown(page).getByTestId('pin-door-name')).toHaveText(TWO_LINES);
    for (const size of sizesOf('375x762', '375x610', '375x667', '1280x776', '1280x761', '1280x680')) {
      await expectWholePad(page, size);
      if (size.width < 600) {
        const name = shown(page).getByTestId('pin-door-name');
        const lines = await name.evaluate((element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          return new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size;
        });
        expect(lines, `the name on two lines at ${size.label}`).toBe(2);
      }
      await capture(page, `${KEY}-device-limit-two-lines-${size.label}`);
    }
  } finally {
    await page.unroute(door);
  }
});
