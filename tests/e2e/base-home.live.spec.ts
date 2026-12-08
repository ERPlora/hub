// The Home's one live stream, at the sizes of base-home-helpers.ts; the rest of the Home is in base-home.spec.ts.
// flow: BASE-F06 BASE-F08
import { type Browser, expect, type Page, test, type ViewportSize } from '@playwright/test';

import { hostPage } from './login';
import { A } from './stack';
import { VIEWPORTS } from './base-home-helpers';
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

/** The components of `a`'s default panels that bring their own (`apps/<app>/frontend/components/`), the income and the
 *  expenses of the month, by their module. */
const PANEL_PIECE = /\/(RevenuePanel|ExpensePanel)[.-]/;

/** The Home loaded with each module `late` names arriving a second late, whatever the machine's load: the stream opens
 *  once, with `ops` in it, never cut and opened again for them. The page that signed in is left first: its own stream is
 *  not counted. */
async function oneStreamWhenLate(browser: Browser, viewport: ViewportSize, late: RegExp, ops: string[]): Promise<void> {
  const { context, page } = await hostPage(browser, A, { viewport, next: '/' });
  await page.goto('about:blank');
  await page.route(
    (url) => late.test(url.pathname),
    async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await route.continue();
    },
  );
  const { opened, cut } = countLiveOpens(page);
  // Their queries only come in a stream opened once those modules mounted: by then any reopening has happened.
  const withThem = page.waitForRequest((request) => isLiveStream(request.url()) && ops.every((op) => liveOps(request.url()).includes(op)));
  await page.goto(`${A}/`);
  await withThem;
  await panelOnOneStream(page, cut, opened);
  await context.close();
}

// On a slow device base's chrome can arrive well after the screen's queries: the stream still carries the bell's
// `base.bell.counters` and the apps beside the pane (`base.app.list`) in one go.
for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  test(`BASE-F06 BASE-F08 — the Home opens one live stream when base's chrome arrives late, at ${label}`, async ({ browser }) => {
    await oneStreamWhenLate(browser, viewport, CHROME_PIECE, ['base.bell.counters', 'base.app.list']);
  });
}

// A panel's own component can arrive as late: the stream still carries the month's income and expenses in one go.
for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  test(`BASE-F06 BASE-F08 — the Home opens one live stream when its panels' own components arrive late, at ${label}`, async ({ browser }) => {
    await oneStreamWhenLate(browser, viewport, PANEL_PIECE, ['invoice.invoice.revenue', 'expense.balance.summary']);
  });
}
