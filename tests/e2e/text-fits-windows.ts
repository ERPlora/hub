// The windows a press opens, for windows-text-fits.spec.ts: the form a person fills to add one, to change one or to say yes,
// which no screen shows until the press. While it opens, every write of the page is refused, so a press that saves at once
// saves nothing (what is pressed on a screen, text-fits-openers.ts).
// The walk opens every screen by its address, the first page of a visit, where the browser's Back has nothing of the Hub
// behind it: each window, once measured, is closed with that Back, which closes it and leaves the screen (hub#4096).
import { errors, expect, type Locator, type Page } from '@playwright/test';

import { browserBack } from './browser-back-helpers';
import { shown } from './page-on-view';
import { untilStill } from './still';
import { question, QUESTION } from './unsaved-back-helpers';

/** The window Ionic has presented. */
export const WINDOW = 'ion-modal.show-modal';

/** The window in front, by its id: one may be opened from another. */
export const frontWindow = (page: Page): Promise<string> =>
  page.locator(WINDOW).evaluateAll((windows) => {
    const height = (window: Element): number => Number((window as HTMLElement).style.zIndex);
    return `#${windows.reduce((front, window) => (height(window) >= height(front) ? window : front)).id}`;
  });

/** How long a window may take to come up after its «+», with what it reads as it opens. */
const OPENS_MS = 10_000;

/** The «+» of the lists of the page on view, and the main action a list names in its place («New ticket»). */
export const addButtons = (page: Page): Locator =>
  shown(page).locator('.data-table__add-button:is([data-testid$="-add"], [data-testid$="-primary-action"]):visible');

const refusing = new WeakSet<Page>();
/** Refuses every write of `page` from now on. */
export async function refuseWrites(page: Page): Promise<void> {
  if (refusing.has(page)) return;
  refusing.add(page);
  await page.route('**/api/**', (route) => (route.request().method() === 'GET' ? route.fallback() : route.abort('blockedbyclient')));
}

/** The windows a page has open and the address it is at. By its path: a list says in its query which of its windows is
 *  open. */
export interface OnView {
  windows: number;
  path: string;
}
export const onView = async (page: Page): Promise<OnView> => ({ windows: await page.locator(WINDOW).count(), path: new URL(page.url()).pathname });

/** Whether a window comes up over `before` within `ms`; a page that goes to another address is not waited for. */
export async function windowOver(page: Page, before: OnView, ms: number): Promise<boolean> {
  try {
    await page.waitForFunction(
      ([window, count, path]) => document.querySelectorAll(window).length > count || location.pathname !== path,
      [WINDOW, before.windows, before.path] as const,
      { timeout: ms },
    );
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) throw error;
  }
  return (await page.locator(WINDOW).count()) > before.windows;
}

/** Presses what `press` presses and says whether a window came up within `ms`: what opens a page of its own the walk
 *  measures as a screen, and what saves at once is refused. */
export async function windowOf(page: Page, press: () => Promise<unknown>, ms = OPENS_MS): Promise<boolean> {
  await refuseWrites(page);
  const before = await onView(page);
  await press();
  return windowOver(page, before, ms);
}

/** `windowOf` the `index`-th «+» of the page on view. */
export const windowOfAdd = (page: Page, index: number): Promise<boolean> => windowOf(page, () => addButtons(page).nth(index).click());

/** The browser's Back closes the window in front, and only it: `screen` is still there, at its address. One where the walk
 *  has chosen in a picker asks «Discard changes?» first. */
export async function backClosesTheWindow(page: Page, screen: string): Promise<void> {
  const path = new URL(page.url()).pathname;
  await untilStill(page);
  await browserBack(page);
  const open = page.locator(WINDOW);
  const left = (await open.count()) - 1;
  // Not any confirmation: the window on view may be one, and its button does what it asks about.
  const asked = question(page).filter({ hasText: QUESTION });
  await expect.poll(async () => (await open.count()) === left || (await asked.isVisible()), `Back closes ${screen}'s window or asks`).toBe(true);
  if (await asked.isVisible()) {
    await untilStill(page);
    await asked.locator('.ep-form-modal__submit').click();
  }
  await expect(open, `Back closes ${screen}`).toHaveCount(left);
  expect(new URL(page.url()).pathname, `Back leaves ${screen} on view`).toBe(path);
}
