// flow: BASE-F92
// With the assistant's panel open, Escape closes only what is on top of it: an open menu (the quote sheet's own «⋮» on a
// computer, the bar's «⋮» on a tablet beside the panel) closes and the panel stays open, also when Escape comes while the
// menu is still opening and the focus is not in it yet; with nothing over it, Escape closes the panel.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { panel } from './assistant-panel';
import { hostPage, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { openAssistant, topbarMore } from './topbar';

const [PHONE, TABLET, DESK] = THREE_SIZES;
const QUOTE = '/invoice/quotes/new';

const openMenu = (page: Page): Locator => page.locator('ion-popover:not(.overlay-hidden)');

/** While Ionic opens a menu it is on screen with the focus still on the page: Ionic moves it in once it has opened. */
async function menuOpening(page: Page): Promise<void> {
  await page.waitForFunction(
    () => document.querySelector('ion-popover:not(.overlay-hidden)') && !document.activeElement?.closest('ion-popover'),
    undefined,
    { polling: 'raf' },
  );
}

let context: BrowserContext;

test.afterEach(async () => {
  await context?.close();
});

async function signedIn(browser: Browser, language: 'en' | 'es', viewport: { width: number; height: number }): Promise<Page> {
  let page: Page;
  ({ context, page } =
    language === 'es' ? await signedInSpanish(browser, viewport, QUOTE) : await hostPage(browser, A, { next: QUOTE, viewport }));
  return page;
}

async function escapeClosesOnlyTheMenu(page: Page, door: Locator): Promise<void> {
  await openAssistant(page);
  await door.click();
  await menuOpening(page);
  await page.keyboard.press('Escape');
  await expect(openMenu(page)).toHaveCount(0);
  await expect(panel(page)).toHaveAttribute('data-open', 'true');
  await door.click();
  await expect(openMenu(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(openMenu(page)).toHaveCount(0);
  await expect(panel(page)).toHaveAttribute('data-open', 'true');
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
}

for (const language of ['es', 'en'] as const) {
  test(`at ${DESK.width}x${DESK.height} (${language}), Escape on the quote sheet's own «⋮» closes the menu and leaves the panel open`, async ({ browser }) => {
    const page = await signedIn(browser, language, DESK);
    await escapeClosesOnlyTheMenu(page, shown(page).locator('[data-testid=sheet-more]'));
  });

  test(`at ${TABLET.width}x${TABLET.height} (${language}), Escape on the bar's «⋮» beside the panel closes the menu and leaves the panel open`, async ({ browser }) => {
    const page = await signedIn(browser, language, TABLET);
    await escapeClosesOnlyTheMenu(page, topbarMore(page));
  });

  test(`at ${PHONE.width}x${PHONE.height} (${language}), with nothing over the panel, Escape closes it`, async ({ browser }) => {
    const page = await signedIn(browser, language, PHONE);
    await openAssistant(page);
    await page.keyboard.press('Escape');
    await expect(panel(page)).toHaveAttribute('data-open', 'false');
  });
}
