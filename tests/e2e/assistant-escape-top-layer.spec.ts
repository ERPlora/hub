// flow: BASE-F92
// With the assistant's panel open, Escape closes only what is on top of it: an open menu (the quote sheet's own «⋮» on a
// computer, the bar's «⋮» on a tablet beside the panel) closes and the panel stays open, also when Escape comes while the
// menu is still opening and the focus is not in it yet; with nothing over it, Escape closes the panel.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { hostPage, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { panel } from './assistant-panel';
import { openAssistant, topbarMore } from './topbar';

const [PHONE, TABLET, DESK] = THREE_SIZES;
const QUOTE = '/invoice/quotes/new';

const openMenu = (page: Page): Locator => page.locator('ion-popover:not(.overlay-hidden)');

/** Opens the menu behind `door` and presses Escape while Ionic is still opening it: the menu is on screen with the focus
 *  still on the page, and Ionic moves it in once its entry, about 100 ms, has played. The page itself presses the key at
 *  the first frame the menu is painted, on whatever has the focus, as the keyboard would: a key sent from the test comes
 *  a round trip later, and on a busy machine that is after the entry. It records where the focus was then. */
async function escapeWhileOpening(page: Page, door: Locator): Promise<void> {
  await page.evaluate(() => {
    const watch = new MutationObserver(() => {
      // Just mounted, before Stencil hydrates it, a menu has no `overlay-hidden` yet: it is not opening.
      if (!document.querySelector('ion-popover.hydrated:not(.overlay-hidden)')) return;
      watch.disconnect();
      requestAnimationFrame(() => {
        const focused = document.activeElement ?? document.body;
        Object.assign(window, { e2eFocusInMenu: !!focused.closest('ion-popover') });
        const escape = { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true, composed: true };
        focused.dispatchEvent(new KeyboardEvent('keydown', escape));
      });
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
  });
  await door.click();
  await page.waitForFunction(() => 'e2eFocusInMenu' in window);
  const inMenu = await page.evaluate(() => (window as unknown as { e2eFocusInMenu?: boolean }).e2eFocusInMenu);
  expect(inMenu, 'Escape came while the menu was opening, the focus not in it yet').toBe(false);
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
  await escapeWhileOpening(page, door);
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
