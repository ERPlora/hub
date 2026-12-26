// flow: SERVICE-F12 — «Create package» pressed with a name and no service, the person up at the start of «New package»:
// the window sends nothing and brings «Add at least one service…», which it writes under the lines, into view, read
// whole above its buttons. Before, where the window is taller than the screen, nothing moved and the reason stayed at
// its foot: the button seemed to do nothing. At 1440×900, 820×1180, 375×667 and the tablet of the QA in landscape
// (1280×761), where it was seen. Nothing is saved.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { fill, presentedDialog } from './inventory-helpers';
import { login, TABLET } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { expectUncovered } from './uncovered';

const SIZES = [...FLEET_SIZES, TABLET];
const NO_LINES = /(Add at least one service: a package with no lines cannot be redeemed\.|Añade al menos un servicio: un paquete sin líneas no se puede canjear\.)/;
const turnedOn: string[] = [];

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** «New package» open, with only its name typed and its fields scrolled back to their start. */
async function namedOnly(page: Page): Promise<Locator> {
  const form = await presentedDialog(page, 'service-package-form', () => shown(page).locator('[data-testid=service-packages-add]').click());
  await fill(form, 'service-package-form-name', 'E2E Svc no lines');
  await form.locator('.ep-form-modal__body').evaluate((body) => body.scrollTo({ top: 0 }));
  return form;
}

/** Closes the window as it opened: the name emptied, so it does not ask before closing. */
async function closed(form: Locator): Promise<void> {
  await fill(form, 'service-package-form-name', '');
  await form.locator('[data-testid=service-package-form-close]').click();
  await expect(form).toBeHidden();
}

test('SERVICE-F12: «Create package» with no service brings «Add at least one service…» into view', async ({ page }) => {
  await login(page, A, '/');
  await turnOnMissing(page.context(), A, ['tax', 'service'], turnedOn);
  await page.goto('/service/packages');
  await shown(page).locator('[data-testid=service-packages-add]').waitFor({ state: 'visible' });
  for (const size of SIZES) {
    await page.setViewportSize(size);
    const form = await namedOnly(page);
    const reason = form.locator('[data-testid=service-package-form-no-lines]');
    await form.locator('.ep-form-modal__submit').click();
    await expect(reason).toContainText(NO_LINES);
    await expect(reason, `at ${size.width}×${size.height}: the press brings the reason into view`).toBeInViewport({ ratio: 1 });
    await expectUncovered(reason, `at ${size.width}×${size.height}: the reason is read whole above the buttons`);
    await expect(form, 'nothing is sent: the window stays open').toBeVisible();
    await capture(page, `APP-SERVICE-F12-no-lines-in-view-${size.width}x${size.height}`);
    await closed(form);
  }
});
