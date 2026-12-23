// The window the «+» of a list opens, for screens-text-fits.spec.ts: the form a person fills to add one, which no screen
// shows until the press. While it opens, every write of the page is refused, so a «+» that saves at once saves nothing.
import { errors, type Locator, type Page } from '@playwright/test';

import { shown } from './page-on-view';

/** The window Ionic has presented. */
export const WINDOW = 'ion-modal.show-modal';

/** How long a window may take to come up after its «+», with what it reads as it opens. */
const OPENS_MS = 10_000;

/** The «+» of the lists of the page on view. */
export const addButtons = (page: Page): Locator => shown(page).locator('.data-table__add-button[data-testid$="-add"]:visible');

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
