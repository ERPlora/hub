// The window the «+» of a list opens, for screens-text-fits.spec.ts: the form a person fills to add one, which no screen
// shows until the press. While it opens, every write of the page is refused, so a «+» that saves at once saves nothing.
// The walk opens every screen by its address, the first page of a visit, where the browser's Back has nothing of the Hub
// behind it: each window, once measured, is closed with that Back, which closes it and leaves the screen (hub#4096).
import { errors, expect, type Locator, type Page } from '@playwright/test';

import { browserBack } from './browser-back-helpers';
import { shown } from './page-on-view';
import { untilStill } from './still';
import { question } from './unsaved-back-helpers';

/** The window Ionic has presented. */
export const WINDOW = 'ion-modal.show-modal';

/** How long a window may take to come up after its «+», with what it reads as it opens. */
const OPENS_MS = 10_000;

/** The «+» of the lists of the page on view, and the main action a list names in its place («New ticket»). */
export const addButtons = (page: Page): Locator =>
  shown(page).locator('.data-table__add-button:is([data-testid$="-add"], [data-testid$="-primary-action"]):visible');

/** Refuses every write of `page` from now on. */
export async function refuseWrites(page: Page): Promise<void> {
  await page.route('**/api/**', (route) => (route.request().method() === 'GET' ? route.fallback() : route.abort('blockedbyclient')));
}

/** Presses the `index`-th «+» of the page on view and says whether a window came up: one that opens a page of its own,
 *  the walk measures as a screen. */
export async function windowOfAdd(page: Page, index: number): Promise<boolean> {
  await refuseWrites(page);
  const from = page.url();
  await addButtons(page).nth(index).click();
  try {
    await page.waitForFunction(([window, address]) => !!document.querySelector(window) || location.href !== address, [WINDOW, from], {
      timeout: OPENS_MS,
    });
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) throw error;
  }
  return (await page.locator(WINDOW).count()) > 0;
}

/** The browser's Back closes the window of a «+», and only it: `screen` is still there, at its address. One where the walk
 *  has chosen in a picker asks «Discard changes?» first. */
export async function backClosesTheWindow(page: Page, screen: string): Promise<void> {
  const path = new URL(page.url()).pathname;
  await untilStill(page);
  await browserBack(page);
  const open = page.locator(WINDOW);
  const asked = question(page);
  await expect.poll(async () => (await open.count()) === 0 || (await asked.isVisible()), `Back closes ${screen}'s window or asks`).toBe(true);
  if (await asked.isVisible()) {
    await untilStill(page);
    await asked.locator('.ep-form-modal__submit').click();
  }
  await expect(open, `Back closes the window of the «+» of ${screen}`).toHaveCount(0);
  expect(new URL(page.url()).pathname, `Back leaves ${screen} on view`).toBe(path);
}
