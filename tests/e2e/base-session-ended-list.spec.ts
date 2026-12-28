// flow: BASE-F58 (base/WORKBOOK.md)
// The owner of `a` on Demo's list, with the Hub in Spanish, when their session expires (as when the shift is over): the
// next thing they open there (a search, which follows a new query) finds no session, and the page reloads
// by itself (`@erplora/ui`, `host-closed.ts`), through the SaaS and back in. On a tablet that reload takes a few
// seconds, so here it is held: meanwhile the list never shows a load error, and once it goes on, the page is back on
// the list. Each size leaves a capture of the list back in. A held reload freezes Playwright's calls into the page (an
// evaluate, and so a capture, waits for the new document): the page itself reports a load error, through a binding.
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

/** Whether a list's load error (`[data-role=load-error]`) has been on the page since this was called. */
async function watchLoadErrors(page: Page): Promise<() => boolean> {
  let seen = false;
  await page.exposeFunction('e2eLoadErrorSeen', () => {
    seen = true;
  });
  await page.evaluate(() => {
    const report = () => {
      if (document.querySelector('[data-role=load-error]')) void (window as unknown as { e2eLoadErrorSeen: () => Promise<void> }).e2eLoadErrorSeen();
    };
    report();
    new MutationObserver(report).observe(document.body, { subtree: true, childList: true });
  });
  return () => seen;
}

/** The page's document loads, held until `release()`: the page asked to reload but stays on view. */
async function holdReloads(page: Page): Promise<{ held: Route[]; release: () => Promise<void> }> {
  const held: Route[] = [];
  let holding = true;
  const handler = async (route: Route) => {
    if (holding && route.request().isNavigationRequest()) held.push(route);
    else await route.fallback();
  };
  await page.route('**/*', handler);
  return {
    held,
    // The held loads go on first: unrouting before would hand them on by itself.
    release: async () => {
      holding = false;
      for (const route of held) await route.continue();
      await page.unroute('**/*', handler);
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

    const loadErrorSeen = await watchLoadErrors(page);
    const reload = await holdReloads(page);
    await shown(page).locator('[data-testid=demo-items-search] input').fill('session ended');

    await expect.poll(() => reload.held.length, { message: 'the page asked to reload' }).toBeGreaterThan(0);
    await new Promise((watched) => setTimeout(watched, WATCHED_MS));
    expect(loadErrorSeen(), 'a load error on the list while the page reloads').toBe(false);

    await reload.release();
    await expect(page).toHaveURL(new RegExp(`^${A}/demo/items`), { timeout: 30_000 });
    await listReady(page);
    await expect(shown(page).locator('[data-role=load-error]')).toHaveCount(0);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await listReady(page);
      await capture(page, `BASE-F58-list-back-in-${size.width}x${size.height}`);
    }
  } finally {
    await context.close();
  }
});
