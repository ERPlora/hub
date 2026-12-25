// The browser's own Back (Chrome's on an Android tablet or a phone), in the browser, with no installed app (BASE-F05).
import { expect, type Page, test, type ViewportSize } from '@playwright/test';

import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { openInside } from './router';
import { A } from './stack';
import { untilStill } from './still';

/** The browser's own Back, as its button (or Android's Back in Chrome) gives it. */
export async function browserBack(page: Page): Promise<void> {
  await page.goBack({ waitUntil: 'commit' });
}

/** The page the visit comes from, no page of the Hub: a press that leaves the Hub lands on it. */
export const BEFORE = 'about:blank';

/** `address` opened as a QR, a bookmark or a link of another site opens it: the first page of the Hub in the history. */
export async function firstPage(page: Page, address: string): Promise<void> {
  await page.goto(BEFORE);
  await page.goto(address);
}

/** A screen opened from Home inside the Hub, as its links do: the history behind it is the app's own. */
export async function fromHome(page: Page, path: string): Promise<void> {
  await page.goto(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  await openInside(page, path);
  await expect(page).toHaveURL(new RegExp(`^${A}${path}`));
  await untilStill(page);
}

/** The owner signs in once before the file's first test, and the session is kept for the sweep of its screens. */
export function ownerSignedInForTheFile(): void {
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    await login(page, A);
    await saveSessionForTheSweep(page.context());
    await page.close();
  });
}

/** The same tests at a computer's size and at a phone's, which is touched. */
export function onComputerAndPhone(computer: ViewportSize, phone: ViewportSize, define: () => void): void {
  for (const size of [computer, phone]) {
    test.describe(`${size.width}x${size.height}`, () => {
      test.use({ viewport: size, hasTouch: size === phone });
      define();
    });
  }
}
