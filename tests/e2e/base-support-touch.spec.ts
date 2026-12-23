// flow: BASE-F135
// The hub's «Soporte» by touch, on Chrome on an Android tablet held sideways. While a box has the cursor there, Ionic
// keeps room for the on-screen keyboard under the page's content; the keyboard closes on tapping «Send», so the box has
// to let the cursor go or it stays halfway up the screen, over an empty band, with the message just sent out of sight.
// On a phone, a short message goes out before Ionic has finished bringing the box into view, with one tap on «Send» or
// with the repeat a phone adds 0.15 s later: the box goes back down all the same.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { touchTwice } from './click-landing';
import { login } from './login';
import { shown, testid } from './page-on-view';
import { psql } from './psql';
import { OWNER } from './saas-sign-in';
import { A } from './stack';
import { forgetConversation } from './support-agent';

/** Ionic only keeps the keyboard's room in a phone's or a tablet's browser, which it tells by the user agent. */
const ANDROID_TABLET =
  'Mozilla/5.0 (Linux; Android 14; TB370FU) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const forget = (): void => {
  forgetConversation(OWNER.email);
  psql('delete from base_supportunread');
};

test.use({ hasTouch: true, userAgent: ANDROID_TABLET, viewport: { width: 1280, height: 800 } });
test.beforeEach(forget);
test.afterAll(forget);

async function rectOf(locator: Locator): Promise<{ top: number; bottom: number }> {
  const rect = await locator.boundingBox();
  if (!rect) throw new Error(`${String(locator)} is not on screen`);
  return { top: rect.y, bottom: rect.y + rect.height };
}

/** How far the box is from the bottom of the screen. */
async function gapUnderTheBox(page: Page): Promise<number> {
  const { bottom } = await rectOf(testid(page, 'support-chat-input'));
  return Math.round((page.viewportSize()?.height ?? 0) - bottom);
}

test('by touch: after sending, the box stays at the bottom and the message sent is on screen', async ({ page }) => {
  await login(page, A, '/support');
  await expect(testid(page, 'support-chat-empty')).toBeVisible();
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
  const atRest = await gapUnderTheBox(page);

  // While it brings the box into view, Ionic lays a copy of it on top.
  const textarea = testid(page, 'support-chat-input').locator('textarea:not(.cloned-input)');
  await textarea.tap();
  await textarea.fill('No veo a mi camarera nueva en la lista.');
  await testid(page, 'support-chat-send').tap();
  const sent = testid(page, 'support-chat-message');
  await expect(sent).toHaveCount(1);
  await expect(textarea).toHaveValue('');

  await expect.poll(() => gapUnderTheBox(page)).toBe(atRest);
  await expect(textarea).not.toBeFocused();
  const message = await rectOf(sent);
  expect(message.top).toBeGreaterThanOrEqual((await rectOf(shown(page).locator('ion-header'))).bottom);
  expect(message.bottom).toBeLessThanOrEqual((await rectOf(testid(page, 'support-chat-input'))).top);
});

const SENDS: Array<[string, (page: Page, button: Locator) => Promise<void>]> = [
  ['one tap', (_page, button) => button.tap()],
  ['a double tap', (page, button) => touchTwice(page, button)],
];
for (const [taps, press] of SENDS) {
  test(`on a phone: a short message sent at once, with ${taps}, leaves the box at the bottom`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await login(page, A, '/support');
    await expect(testid(page, 'support-chat-empty')).toBeVisible();
    const atRest = await gapUnderTheBox(page);

    // Not `textarea.tap()` and `fill`, which wait for Ionic to finish with the box: a person does not.
    const box = await rectOf(testid(page, 'support-chat-input'));
    await page.touchscreen.tap(195, (box.top + box.bottom) / 2);
    await page.keyboard.insertText('Hola');
    await press(page, testid(page, 'support-chat-send'));

    await expect(testid(page, 'support-chat-message')).toHaveCount(1);
    await expect.poll(() => gapUnderTheBox(page)).toBe(atRest);
    await capture(page, `support-sent-at-once-${taps.replaceAll(' ', '-')}`);
  });
}
