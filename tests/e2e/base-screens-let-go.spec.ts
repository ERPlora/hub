// flow: BASE-F05 — going back and forth between the same screens keeps the page's memory where it was (hub#4737). Ionic
// keeps every screen visited mounted under the next one, each with its own top bar, and the help's «?» of every bar
// comes and goes with the screen in view: the demo app, the one module kept out of the store, has no help, Customers
// does. A button that left a bar used to stay in memory with its icon, its listeners and its Vue component; twenty trips
// left the page holding hundreds of nodes more. Measured as Chrome counts it once garbage is collected.
// Safari also kept the styles of every window opened, about 2 MB each, when a script had written the window's `style`:
// no window opened on its own carries one, from the moment it opens until it has closed. Nothing is saved.
import { expect, type CDPSession, type Page, test } from '@playwright/test';

import { appsOnForTheFile } from './local-owner-apps';
import { shown } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { openInside } from './router';

appsOnForTheFile(['customer', 'demo']);

const WITH_HELP = '/customer/customers';
const WITHOUT_HELP = '/demo/items';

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

/** The top bar's buttons of the screen in view, in their order. */
async function barOf(page: Page): Promise<string[]> {
  return shown(page)
    .locator('ion-header ion-buttons ion-button')
    .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-testid') ?? button.getAttribute('title') ?? ''));
}

async function open(page: Page, path: string): Promise<void> {
  await openInside(page, path);
  await expect(page).toHaveURL(new RegExp(`${path}$`));
  await expect(shown(page).locator('[data-testid="help-button"]')).toHaveCount(path === WITH_HELP ? 1 : 0);
}

async function trip(page: Page): Promise<void> {
  await open(page, WITH_HELP);
  await open(page, WITHOUT_HELP);
}

test('going back and forth between two screens keeps the page holding what it held', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1280, height: 900 }, { language: 'es' });
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('HeapProfiler.enable');
    await shown(page).waitFor();
    await trip(page);
    await open(page, WITH_HELP);
    const bar = await barOf(page);
    expect(bar).toContain('help-button');
    await trip(page);
    const before = await held(cdp);
    for (let turn = 0; turn < 20; turn += 1) await trip(page);
    const after = await held(cdp);
    await open(page, WITH_HELP);
    expect(await barOf(page), 'the «?» comes back to its place in the bar').toEqual(bar);
    const added = `held before ${JSON.stringify(before)}, after twenty trips ${JSON.stringify(after)}`;
    expect(after.jsEventListeners - before.jsEventListeners, added).toBeLessThanOrEqual(10);
    expect(after.nodes - before.nodes, added).toBeLessThanOrEqual(50);
  } finally {
    await context.close();
  }
});

test('a window opened on its own never carries a style written by a script', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 375, height: 667 }, { language: 'es' });
  try {
    await openInside(page, WITH_HELP);
    await page.evaluate(() => {
      const written = ((window as unknown as { written: string[] }).written = []) as string[];
      new MutationObserver((changes) => {
        for (const { target } of changes) {
          const style = (target as HTMLElement).getAttribute('style');
          if ((target as HTMLElement).localName === 'ion-modal' && style !== null) written.push(style);
        }
      }).observe(document.body, { subtree: true, attributeFilter: ['style'] });
    });
    await shown(page).getByRole('button', { name: 'Añadir', exact: true }).click();
    const form = page.getByTestId('customer-create');
    await expect(form).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(form).toBeHidden();
    expect(await page.evaluate(() => (globalThis as unknown as { written: string[] }).written)).toEqual([]);
  } finally {
    await context.close();
  }
});
