// flow: BASE-F58 (base/WORKBOOK.md)
// The owner of `a` on Demo's list, with the Hub in Spanish, when their session expires (as when the shift is over): the
// next thing they open there (a search, which follows a new query) finds no session, and the page reloads
// by itself (`@erplora/ui`, `host-closed.ts`), through the SaaS and back in. On a tablet that reload takes a few
// seconds, so here it is held: meanwhile the list never shows a load error, and once it goes on, the page is back on
// the list. Each size leaves a capture of the list while the reload is held.
import { expect, type Page, type Route, test } from '@playwright/test';

import { capture } from './captures';
import { listReady } from './demo-items';
import { hostPage } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { THREE_SIZES } from './screen';
import { A } from './stack';

/** How long the list is watched while the reload is held: longer than a reload takes on a tablet. */
const WATCHED_MS = 3000;

/** The page from now on records whether a list's load error was ever on it (`[data-role=load-error]`). */
async function watchLoadErrors(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen = () => document.querySelector('[data-role=load-error]') !== null;
    Object.assign(window, { e2eLoadErrorSeen: seen() });
    new MutationObserver(() => {
      if (seen()) Object.assign(window, { e2eLoadErrorSeen: true });
    }).observe(document.body, { subtree: true, childList: true });
  });
}

const loadErrorSeen = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as { e2eLoadErrorSeen?: boolean }).e2eLoadErrorSeen === true);

/** The page's document loads, held until `release()`: the page asked to reload but stays on view. */
async function holdReloads(page: Page): Promise<{ held: Route[]; release: () => Promise<void> }> {
  const held: Route[] = [];
  const handler = async (route: Route) => {
    if (route.request().isNavigationRequest()) held.push(route);
    else await route.fallback();
  };
  await page.route('**/*', handler);
  return {
    held,
    release: async () => {
      await page.unroute('**/*', handler);
      for (const route of held) await route.continue();
    },
  };
}

test('BASE-F58: the session ends, and the list opened next shows no load error while the page goes in again', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { next: '/demo/items', fresh: true, viewport: { width: 1440, height: 900 } });
  try {
    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    const streaming = page.waitForResponse((answer) => new URL(answer.url()).pathname === '/api/live' && answer.status() === 200);
    await page.reload();
    await streaming;
    await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
    await listReady(page);

    // The hub's own session, not the SaaS's, which the browser also sends to it.
    const host = new URL(A).hostname;
    const session = (await context.cookies(A)).find((cookie) => cookie.name === 'sessionid' && cookie.domain === host)?.value;
    expect(session, 'the hub session of this browser').toBeTruthy();
    psql(`UPDATE django_session SET expire_date = now() - interval '1 minute' WHERE session_key = '${session}'`);
    expect(psql(`SELECT count(*) FROM django_session WHERE session_key = '${session}' AND expire_date > now()`)).toBe('0');

    await watchLoadErrors(page);
    const reload = await holdReloads(page);
    await shown(page).locator('[data-testid=demo-items-search] input').fill('session ended');

    await expect.poll(() => reload.held.length, { message: 'the page asked to reload' }).toBeGreaterThan(0);
    await page.evaluate((ms) => new Promise((watched) => setTimeout(watched, ms)), WATCHED_MS);
    expect(await loadErrorSeen(page), 'a load error on the list while the page reloads').toBe(false);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await capture(page, `BASE-F58-list-while-leaving-${size.width}x${size.height}`);
    }
    expect(await loadErrorSeen(page), 'a load error on the list while the page reloads').toBe(false);

    await page.setViewportSize({ width: 1440, height: 900 });
    await reload.release();
    await expect(page).toHaveURL(new RegExp(`^${A}/demo/items`), { timeout: 30_000 });
    await listReady(page);
    await expect(shown(page).locator('[data-role=load-error]')).toHaveCount(0);
  } finally {
    await context.close();
  }
});
