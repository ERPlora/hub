// «Language» in «My profile» (BASE-F64), chosen as a person does, for any spec that changes the language on the fly.
import { expect, type Page } from '@playwright/test';

import { shown } from './page-on-view';

/** The language whose option says `label` (in the screen's language) chosen, and saved by the server. */
export async function chooseLanguage(page: Page, label: string): Promise<void> {
  const saving = page.waitForResponse(
    (response) => response.url().endsWith('/api/me/preferences') && response.request().method() === 'POST',
  );
  await shown(page).getByTestId('profile-language').click();
  await page.locator('ion-select-popover ion-radio').filter({ hasText: new RegExp(`^\\s*${label}\\s*$`) }).click();
  expect((await saving).status()).toBe(200);
  // The next choice opens a popover of its own: a select tapped while this one is still leaving opens none.
  await expect(page.locator('ion-select-popover')).toHaveCount(0);
}
