// flow: BASE-F64, FLOW-F02
// Choosing a language in «My profile» changes the open app at once, without reloading, and a select says its chosen
// option in the new language too: the order of the Automations list, left open behind «My profile» and come back to
// with the browser's Back (the back gesture of the Android app), follows the screen in both directions, at a phone, a
// tablet and a desk. Its automations are named «E2E LiveLanguageSelect …».
import { expect, type Page, test } from '@playwright/test';

import { openUserCard } from './access-door';
import { capture } from './captures';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { expectOneLanguage } from './screen-language';
import { A } from './stack';

const TAG = 'E2E LiveLanguageSelect';

test.beforeAll(() => deleteFlowsNamed(TAG));
test.afterAll(() => deleteFlowsNamed(TAG));

/** The text the order select paints for its chosen option, inside its shadow root: what the person reads. */
const orderText = (page: Page) => shown(page).locator('[data-testid=flow-list-sort] .select-text');

/** «My profile» opened from the user menu, on top of the screen that was open: nothing is reloaded. */
async function openProfile(page: Page): Promise<void> {
  await openUserCard(page);
  await page.locator('ion-popover [data-testid="user-menu-profile"]').click();
  await expect(shown(page).getByTestId('profile-language')).toBeVisible();
}

/** The language `value` chosen by its option `label` (written in the screen's language), saved by the server. */
async function chooseLanguage(page: Page, label: string): Promise<void> {
  const saving = page.waitForResponse(
    (response) => response.url().endsWith('/api/me/preferences') && response.request().method() === 'POST',
  );
  await shown(page).getByTestId('profile-language').click();
  await page.locator('ion-select-popover ion-radio').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).click();
  expect((await saving).status()).toBe(200);
  await expect(page.locator('ion-select-popover')).toHaveCount(0);
}

/** Back from «My profile» to the list it was opened over, still open behind it. */
async function backToTheList(page: Page): Promise<void> {
  await page.goBack();
  await expect(page).toHaveURL(/\/flow\/automations/);
  await expect(shown(page).getByTestId('flow-list-section')).toBeVisible();
}

for (const viewport of THREE_SIZES) {
  test(`BASE-F64 the order of the Automations list changes language with the screen, without reloading, at ${viewport.label}`, async ({
    browser,
  }) => {
    test.setTimeout(120_000);
    const name = `${TAG} ${viewport.label} ${Date.now().toString(36)}`;
    const { context, page } = await signedInSpanish(browser, viewport, '/flow/automations');
    // What the owner had chosen: the language follows the person, and the specs after this one sign in as them.
    let initial = '';
    try {
      await manualFlow(context, name, [{ id: 's1', kind: 'ask', title: `${name}?` }], []);
      await expect(shown(page).getByTestId('flow-list-section')).toBeVisible();
      await expect(orderText(page)).toHaveText('Últimas tocadas primero');
      await page.evaluate(() => {
        document.documentElement.dataset.sameDocument = 'yes';
      });

      await openProfile(page);
      initial = await shown(page)
        .getByTestId('profile-language')
        .evaluate((select) => (select as HTMLElement & { value: string }).value);
      await chooseLanguage(page, 'English');
      await backToTheList(page);
      await expect(orderText(page)).toHaveText('Last touched');
      // Every select of the screen, and every other text of it, says the new language; the recipes come from the server
      // again in it, a moment after the screen's own words.
      await expect(() => expectOneLanguage(shown(page), 'en', `Automations at ${viewport.label}, after choosing English`)).toPass({ timeout: 15_000 });
      await capture(page, `hub-4347-order-in-english-${viewport.label}`);

      await openProfile(page);
      await chooseLanguage(page, 'Español');
      await backToTheList(page);
      await expect(orderText(page)).toHaveText('Últimas tocadas primero');
      await expect(() => expectOneLanguage(shown(page), 'es', `Automations at ${viewport.label}, back in Spanish`)).toPass({ timeout: 15_000 });
      await expect(page.locator('html')).toHaveAttribute('data-same-document', 'yes');
      await capture(page, `hub-4347-order-in-spanish-${viewport.label}`);
      await saveSessionForTheSweep(context);
    } finally {
      expect((await api(context, A, 'POST', '/me/preferences', { language: initial })).status).toBe(200);
      await context.close();
    }
  });
}
