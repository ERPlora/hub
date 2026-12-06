// The Home's one live stream, at the sizes of base-home-helpers.ts; the rest of the Home is in base-home.spec.ts.
// flow: BASE-F06 BASE-F08
import { expect, type Page, test } from '@playwright/test';

import { VIEWPORTS } from './base-home-helpers';
import { hostPage } from './login';
import { A } from './stack';
import { boardValue } from './home-helpers';
import { countLiveOpens, isLiveStream } from './live-streams';

/** The demo's panel «Open items», whose figure only comes through a stream that carries the panel. */
const OPEN_ITEMS = 'demo.open_items';

// The shell carries the person's panels (`widget-list`), so one stream carries the board and its panels' data: the
// board never reopens it for them (`net::ERR_ABORTED`, every query run twice).
for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  test(`BASE-F06 BASE-F08 — the Home opens one live stream, with its panels' data in it, at ${label}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: '/' });
    // The page the login left opens its own stream only once it mounts: the count starts when its panel's figure is in.
    await expect(boardValue(page, OPEN_ITEMS)).toHaveText(/\d/);
    const { opened, cut } = countLiveOpens(page);
    await page.reload();
    // The panel's figure only comes through a stream that carries the panel: by then any reopening has happened.
    await panelOnOneStream(page, cut, opened);
    await context.close();
  });
}

/** The panel's figure came, over the one `/api/live` the page opened, which was never cut. */
async function panelOnOneStream(page: Page, cut: string[], opened: unknown[]): Promise<void> {
  await expect(boardValue(page, OPEN_ITEMS)).toHaveText(/\d/);
  expect(cut).toEqual([]);
  expect(opened).toHaveLength(1);
}

/** The operations an `/api/live` address subscribes to (`?s=`, base64url JSON: `encodeSubscriptions` of @erplora/ui). */
function liveOps(url: string): string[] {
  const list = new URL(url).searchParams.get('s') ?? '';
  return (JSON.parse(Buffer.from(list, 'base64url').toString()) as { op: string }[]).map((subscription) => subscription.op);
}

/** base's three pieces of the chrome (frontend/main.ts `CHROME`), by their module: the source in dev, the chunk in a build. */
const CHROME_PIECE = /\/(TopbarChrome|SidebarFooter|BackgroundChrome)[.-]/;

// On a slow device base's chrome can arrive well after the screen's queries; the stream must still open once, with the
// bell's `base.bell.counters` and the apps beside the pane (`base.app.list`), never cut and opened again for them. Here
// each piece arrives a second late, whatever the machine's load: the screen mounts with its chrome, and one stream
// carries them all. The page that signed in is left first: its own stream is not counted.
for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  test(`BASE-F06 BASE-F08 — the Home opens one live stream when base's chrome arrives late, at ${label}`, async ({ browser }) => {
    const { context, page } = await hostPage(browser, A, { viewport, next: '/' });
    await page.goto('about:blank');
    await page.route(
      (url) => CHROME_PIECE.test(url.pathname),
      async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await route.continue();
      },
    );
    const { opened, cut } = countLiveOpens(page);
    // The chrome's queries only come in a stream opened once its pieces mounted: by then any reopening has happened.
    const withChrome = page.waitForRequest((request) => {
      if (!isLiveStream(request.url())) return false;
      const ops = liveOps(request.url());
      return ops.includes('base.bell.counters') && ops.includes('base.app.list');
    });
    await page.goto(`${A}/`);
    await withChrome;
    await panelOnOneStream(page, cut, opened);
    await context.close();
  });
}
