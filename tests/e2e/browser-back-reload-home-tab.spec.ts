// flow: BASE-F05 — an app opened from Home, the page reloaded, the topbar's arrow back to Home, its «Activity» tab, the
// browser's Forward to the app and the arrow again (hub#4905). The reload starts Ionic's count of the history on the app;
// the Back to Home, before it, left the count one place off, and the tab, which changes only Home's address, took the
// app's place: after Forward the arrow changed the address to Home while the app stayed on view, and did nothing more.
import { type Locator, type Page, test } from '@playwright/test';

import { homeAsFirstPage, onComputerAndPhone, screenOnView } from './browser-back-helpers';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { shown } from './page-on-view';

appsOnForTheFile(['customer']);

const HOME = (on: Locator) => on.locator('[data-testid=home-my-apps]');
const ACTIVITY = (on: Locator) => on.locator('[data-testid=home-activity-search]');
const CUSTOMERS = (on: Locator) => on.getByRole('tab', { name: /^(Customers|Clientes)$/, selected: true });

async function arrowBack(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=topbar-back]').click();
}

onComputerAndPhone({ width: 1440, height: 900 }, { width: 375, height: 812 }, () => {
  test('after a reload, Home’s «Activity» and Forward, the topbar’s arrow shows Home again', async ({ page }) => {
    const size = page.viewportSize();
    await homeAsFirstPage(page);

    await shown(page).locator('[data-testid=home-my-app]').filter({ hasText: /^\s*(Customers|Clientes)\s*$/ }).click();
    await screenOnView(page, '/customer/customers', CUSTOMERS);
    await page.reload();
    await screenOnView(page, '/customer/customers', CUSTOMERS);

    await arrowBack(page);
    await screenOnView(page, '/', HOME);
    await shown(page).locator('[data-testid="tab-activity"]').click();
    await screenOnView(page, '/#actividad', ACTIVITY);

    await page.goForward({ waitUntil: 'commit' });
    await screenOnView(page, '/customer/customers', CUSTOMERS);
    await arrowBack(page);
    await screenOnView(page, '/#actividad', ACTIVITY);
    await capture(page, `BASE-F05-reload-home-tab-${size?.width}x${size?.height}`);
  });
});
