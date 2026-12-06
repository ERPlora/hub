// flow: BASE-F135
// The hub's «Soporte» by touch, on Chrome on an Android tablet held sideways. While a box has the cursor there, Ionic
// keeps room for the on-screen keyboard under the page's content; the keyboard closes on tapping «Send», so the box has
// to let the cursor go or it stays halfway up the screen, over an empty band, with the message just sent out of sight.
import { expect, type Locator, type Page, test } from '@playwright/test';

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
