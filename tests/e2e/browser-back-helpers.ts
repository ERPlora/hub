// The browser's own Back (Chrome's on an Android tablet or a phone), in the browser, with no installed app (BASE-F05).
import { type Dialog, expect, type Locator, type Page, test, type ViewportSize } from '@playwright/test';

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

/** How long a way out that the person stays from is waited for: Playwright never hears that it did not happen. */
const STAY_MS = 2_000;

/** Whether the browser asked during `leave`, with `answer` given to it. */
export async function askedByTheBrowser(page: Page, answer: 'leave' | 'stay', leave: (timeout?: number) => Promise<unknown>): Promise<boolean> {
  let asked = false;
  const onDialog = async (dialog: Dialog): Promise<void> => {
    asked = dialog.type() === 'beforeunload';
    await (answer === 'leave' ? dialog.accept() : dialog.dismiss());
  };
  page.on('dialog', onDialog);
  if (answer === 'leave') await leave();
  else await leave(STAY_MS).catch(() => undefined);
  page.off('dialog', onDialog);
  return asked;
}

/** `address` opened as a QR, a bookmark or a link of another site opens it: the first page of the Hub in the history. */
export async function firstPage(page: Page, address: string): Promise<void> {
  await page.goto(BEFORE);
  await page.goto(address);
}

/** The owner signed in, on Home opened as the first page of the visit, with the session kept for the sweep. */
export async function homeAsFirstPage(page: Page): Promise<void> {
  await login(page, A, '/');
  await saveSessionForTheSweep(page.context());
  await firstPage(page, `${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  await untilStill(page);
}

/** The screen of `path` is the one on view: its address, the only page the outlet shows, and what only it paints
 *  (`mark`, looked for on the page on view). */
export async function screenOnView(page: Page, path: string, mark: (onView: Locator) => Locator): Promise<void> {
  await expect(page).toHaveURL(`${A}${path}`);
  await expect(page.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden)')).toHaveCount(1);
  await expect(page.locator('ion-router-outlet > .ion-page.ion-page-invisible')).toHaveCount(0);
  await expect(mark(shown(page)).first()).toBeVisible();
  await untilStill(page);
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
