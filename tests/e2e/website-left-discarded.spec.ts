// flow: WEBSITE-F02
// A colour written wrong and discarded on the way out through «Mis apps» is gone when the website is opened again: Ionic
// keeps the editor of the website under the screens opened after it, and opening it again shows that same page. It opens
// with the colours saved, as the owner of `a`, in Spanish, at the fleet's three sizes. Nothing is saved.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openFromMyApps } from './topbar';
import { question } from './unsaved-back-helpers';

const primary = (page: Page) => shown(page).locator('[data-testid=website-colour-primary] input');

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`WEBSITE-F02 a colour written wrong and discarded on the way out is gone when the website is opened again, at ${label}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const { context, page } = await signedInSpanish(browser, size, '/website');
    await saveSessionForTheSweep(context);
    await expect(primary(page)).toBeVisible({ timeout: 30_000 });
    const saved = await primary(page).inputValue();
    await primary(page).fill('#12');
    await expect(shown(page).locator('[data-testid=website-save-state]')).toHaveText(/Cambios sin guardar/);

    await openFromMyApps(page, 'Impuestos');
    await question(page).locator('.ep-form-modal__submit').click();
    await page.waitForURL(/\/tax\//);
    await openFromMyApps(page, 'Página web');
    await page.waitForURL(/\/website$/);

    await expect(primary(page)).toHaveValue(saved);
    await expect(shown(page).locator('[data-testid=website-save-state]')).not.toHaveText(/Cambios sin guardar/);
    await capture(page, `website-after-discard-${label}`);
    await context.close();
  });
}
