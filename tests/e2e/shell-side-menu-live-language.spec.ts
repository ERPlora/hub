// flow: BASE-F64
// A language chosen for the person changes the open app at once, without reloading, and the side menu is heard in it
// too. At a desk the menu starts folded to its icons, so the name of each entry is all a screen reader has of it;
// Ionic hands that name to the link it draws inside the entry only once, as it loads. The language is chosen as on
// another device of the same person, which the open app follows at once.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { THREE_SIZES } from './page-on-view';
import { A } from './stack';

const DESK = THREE_SIZES[2];

const sideMenu = (page: Page): Locator => page.locator('ion-menu.dash-menu');

/** Each entry of the side menu as [the name a screen reader hears, on the link inside it; the label it shows]. */
function entries(page: Page): Promise<string[][]> {
  return sideMenu(page)
    .locator('ion-item.nav-item')
    .evaluateAll((items) =>
      items.map((item) => [
        item.shadowRoot?.querySelector('.item-native')?.getAttribute('aria-label') ?? '',
        item.querySelector('ion-label')?.textContent?.trim() ?? '',
      ]),
    );
}

/** The screen speaks `language`, every entry is heard by the label it shows, and Home, the first, is named `home`. */
async function expectHeard(page: Page, language: 'en' | 'es', home: string): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('lang', language);
  await expect(async () => {
    const said = await entries(page);
    expect(said[0]).toEqual([home, home]);
    for (const [heard, label] of said) expect(heard).toBe(label);
  }).toPass({ timeout: 15_000 });
}

test('BASE-F64 the side menu folded to its icons is heard in the new language, without reloading, at a desk', async ({
  browser,
}) => {
  test.setTimeout(120_000);
  const { context, page } = await signedInSpanish(browser, DESK, '/');
  // What the owner had chosen: the language follows the person, and the specs after this one sign in as them.
  const initial = (await api<{ language: string }>(context, A, 'GET', '/me/profile')).data.language;
  const choose = async (language: 'en' | 'es') =>
    expect((await api(context, A, 'POST', '/me/preferences', { language })).status).toBe(200);
  try {
    await expect(sideMenu(page).locator('[data-testid=nav-home]')).toBeVisible();
    await expect(page.locator('ion-split-pane')).toHaveClass(/\brail\b/);
    await expectHeard(page, 'es', 'Inicio');
    await page.evaluate(() => {
      document.documentElement.dataset.sameDocument = 'yes';
    });

    await choose('en');
    await expectHeard(page, 'en', 'Home');
    await capture(page, 'ui-536-side-menu-in-english-1440');

    await choose('es');
    await expectHeard(page, 'es', 'Inicio');
    await expect(page.locator('html')).toHaveAttribute('data-same-document', 'yes');
    await capture(page, 'ui-536-side-menu-in-spanish-1440');
    await saveSessionForTheSweep(context);
  } finally {
    expect((await api(context, A, 'POST', '/me/preferences', { language: initial })).status).toBe(200);
    await context.close();
  }
});
