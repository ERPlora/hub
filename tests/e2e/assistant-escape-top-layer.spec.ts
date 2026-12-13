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
 *  still on the page, and Ionic moves it in once its entry, about 100 ms, has played. The page tells the test at the
 *  first frame the menu is painted (a poll that starts after the click can miss so short a window on a busy machine),
 *  and records where the focus was when the key arrived. */
async function escapeWhileOpening(page: Page, door: Locator): Promise<void> {
  let shows = () => {};
  const menuShown = new Promise<void>((done) => (shows = done));
  await page.exposeBinding('e2eMenuShows', () => shows());
  await page.evaluate(() => {
    const watch = new MutationObserver(() => {
      // Just mounted, before Stencil hydrates it, a menu has no `overlay-hidden` yet: it is not opening.
      if (!document.querySelector('ion-popover.hydrated:not(.overlay-hidden)')) return;
      watch.disconnect();
      requestAnimationFrame(() => void (window as unknown as { e2eMenuShows: () => Promise<void> }).e2eMenuShows());
    });
    watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] });
    const record = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      Object.assign(window, { e2eFocusInMenu: !!document.activeElement?.closest('ion-popover') });
      removeEventListener('keydown', record, true);
    };
    addEventListener('keydown', record, true);
  });
  await door.click();
  await menuShown;
  await page.keyboard.press('Escape');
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
