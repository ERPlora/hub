// flow: BASE-F05 — going back and forth between the same screens keeps the page's memory where it was (hub#4737). Ionic
// keeps every screen visited mounted under the next one, each with its own top bar, and the help's «?» of every bar
// comes and goes with the screen in view: Reports has no help, Customers does. A button that left a bar used to stay
// in memory with its icon, its listeners and its Vue component; twenty trips left the page holding hundreds of nodes
// more. Measured as Chrome counts it once garbage is collected. Nothing is written.
import { expect, type CDPSession, type Page, test } from '@playwright/test';

import { appsOnForTheFile } from './local-owner-apps';
import { shown } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { openInside } from './router';

appsOnForTheFile(['customer', 'reports']);

const WITH_HELP = '/customer/customers';
const WITHOUT_HELP = '/reports/reports';

interface Held {
  nodes: number;
  jsEventListeners: number;
}

/** What the page holds once every unreachable object is collected. */
async function held(cdp: CDPSession): Promise<Held> {
  await cdp.send('HeapProfiler.collectGarbage');
  await cdp.send('HeapProfiler.collectGarbage');
  const { nodes, jsEventListeners } = (await cdp.send('Memory.getDOMCounters')) as Held;
  return { nodes, jsEventListeners };
}

async function trip(page: Page): Promise<void> {
  for (const path of [WITH_HELP, WITHOUT_HELP]) {
    await openInside(page, path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    const help = shown(page).locator('[data-testid="help-button"]');
    await expect(help).toHaveCount(path === WITH_HELP ? 1 : 0);
  }
}

test('going back and forth between two screens keeps the page holding what it held', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1280, height: 900 }, { language: 'es' });
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await shown(page).waitFor();
    await trip(page);
    await trip(page);
    const before = await held(cdp);
    for (let turn = 0; turn < 20; turn += 1) await trip(page);
    const after = await held(cdp);
    const added = `held before ${JSON.stringify(before)}, after twenty trips ${JSON.stringify(after)}`;
    expect(after.jsEventListeners - before.jsEventListeners, added).toBeLessThanOrEqual(10);
    expect(after.nodes - before.nodes, added).toBeLessThanOrEqual(50);
  } finally {
    await context.close();
  }
});
