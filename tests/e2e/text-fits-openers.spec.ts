// flow: e2e-text-fits-openers — what a press brings, as the walk of the windows (windows-text-fits.spec.ts) tells it: a
// window that reads what it shows before it comes up, and says nothing meanwhile, is a window and not a press that opens
// none, which the walk would pass without measuring it.
import { expect, type Page, test } from '@playwright/test';

import { brought } from './text-fits-openers';

const SITE = 'http://openers.test';

/** A screen with one button, whose press runs `press`, where `/read` is answered after `ms`. */
async function screenOf(page: Page, press: string, ms: number): Promise<void> {
  await page.route(`${SITE}/**`, async (route) => {
    if (new URL(route.request().url()).pathname === '/read') {
      await new Promise((done) => setTimeout(done, ms));
      return route.fulfill({ body: 'read' });
    }
    return route.fulfill({
      contentType: 'text/html',
      body: `<div class="ion-page"><button>Open</button></div><script>
        const open = () => document.body.insertAdjacentHTML('beforeend', '<ion-modal class="show-modal" id="w">The form</ion-modal>');
        document.querySelector('button').onclick = () => { ${press} };
      </script>`,
    });
  });
  await page.goto(`${SITE}/list`);
}

const opener = { name: 'the button', press: (page: Page) => page.locator('button').click() };

test.describe('brought: what a press brings', () => {
  test('e2e-text-fits-openers: a window that comes up once it has read, with nothing said meanwhile, is a window', async ({ page }) => {
    await screenOf(page, "fetch('/read').then(() => setTimeout(open, 50))", 2_000);
    expect(await brought(page, opener)).toBe('window');
  });

  test('e2e-text-fits-openers: a press that reads and opens nothing brings nothing', async ({ page }) => {
    await screenOf(page, "fetch('/read')", 1_500);
    expect(await brought(page, opener)).toBe('nothing');
  });

  test('e2e-text-fits-openers: a press that does nothing is told at once', async ({ page }) => {
    await screenOf(page, '', 0);
    const from = Date.now();
    expect(await brought(page, opener)).toBe('nothing');
    expect(Date.now() - from, 'the quiet wait and little more').toBeLessThan(2_500);
  });
});
