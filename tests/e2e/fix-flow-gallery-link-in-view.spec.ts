// A link to a card of the gallery of «Automations» leaves that card in view when the business answers late (hub#4418):
// the first answer of the list says the business is busy, the next one that it has no automation, and the list that
// was above the gallery goes away. The page keeps the scroll it had, as Safari does, which does not anchor it to what
// is on view when something above changes: Chromium is told not to either.
// flow: FLOW-F05
import { expect, test } from '@playwright/test';

import { signedIn } from './flow-helpers';
import { asksFor, isLiveStream, liveAskOf } from './live-subscriptions';
import { shown } from './page-on-view';

const PHONE = { width: 375, height: 667 };
const BUSY = { code: 'base.hub_busy', message: 'There is a lot going on right now. Try again.' };

test('FLOW-F05 a link to a card leaves it in view when the list above was busy at first', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/', PHONE);
  try {
    let answered = false;
    await page.route(
      (url) => isLiveStream(url.href),
      async (route) => {
        const request = route.request();
        if (answered || !asksFor(request, (sub) => sub.op === 'flow.flow.list')) return route.continue();
        answered = true;
        const busy = liveAskOf(request.url())!.add.map(({ id }) => `event: error\ndata: ${JSON.stringify({ id, error: BUSY })}\n\n`);
        await route.fulfill({ contentType: 'text/event-stream', body: `retry: 1500\n\nevent: hello\ndata: {"stream":"s-1","token":"${'0'.repeat(32)}"}\n\n${busy.join('')}` });
      },
    );
    await page.addInitScript(() => {
      const style = new CSSStyleSheet();
      style.replaceSync('* { overflow-anchor: none !important }');
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, style];
    });
    await page.goto('/flow/automations?template=cashClose');
    const screen = shown(page);
    await expect(screen.locator('[data-testid=flow-list-section]')).toBeVisible();
    await expect(screen.locator('[data-testid=flow-list-section]')).toBeHidden({ timeout: 30_000 });
    await expect(screen.locator('[data-testid=flow-page-loading]')).toHaveCount(0);
    await expect(screen.locator('[data-testid=flow-card-cashClose]')).toBeInViewport({ ratio: 0.9 });
  } finally {
    await context.close();
  }
});
