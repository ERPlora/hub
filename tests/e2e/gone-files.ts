// The files a server no longer has, as after a deploy: while a new version rolls out, the server that answers may be
// the one without the file the page asks for. A spec marks the document it starts on to tell a fresh one from it.
import { type Browser, type BrowserContext, expect, type Page } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

/** A screen's file as Vite serves it (dev) or as the build names it (`<Page>-<hash>.js`). */
export const fileOf = (page: string): RegExp => new RegExp(`/${page}(\\.vue|-[\\w-]+\\.js)(\\?.*)?$`);

/** The SPA's entry, the first file of the page's start: as Vite serves it (dev) or as the build names it. */
export const ENTRY = /\/static\/spa\/(frontend\/main\.ts|assets\/main-[\w-]+\.js)(\?.*)?$/;

export interface Gone {
  /** How many requests for the file got the 404. */
  refused(): number;
  /** From now on the server has the file again. */
  back(): void;
}

/** The next `times` requests for `file` get the 404 of a file the server no longer has; the ones after, the file. */
export async function gone(page: Page, file: RegExp, times = 1): Promise<Gone> {
  let refused = 0;
  let left = times;
  await page.route(file, async (route) => {
    if (left <= 0) return route.fallback();
    left -= 1;
    refused += 1;
    return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Not Found' });
  });
  return { refused: () => refused, back: () => (left = 0) };
}

/** Marks the document on view: a fresh document no longer has the mark. */
export async function markDocument(page: Page): Promise<void> {
  await page.evaluate(() => ((window as unknown as { documentBefore?: true }).documentBefore = true));
}

/** True while the document `markDocument` marked is still the one on view. */
export const sameDocument = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as { documentBefore?: true }).documentBefore === true);

/** Home of `a`, signed in and in English at `size`, its document marked. */
export async function markedHome(
  browser: Browser,
  size: { width: number; height: number },
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ locale: 'en-US', viewport: size });
  const page = await context.newPage();
  await login(page, A, '/');
  await expect(shown(page).getByTestId('home-my-apps-add')).toBeVisible();
  await markDocument(page);
  return { context, page };
}
