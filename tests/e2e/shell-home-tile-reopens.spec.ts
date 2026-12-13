// flow: BASE-F05 — a tile of Home opens its app every time, whatever way the person came back to Home: the topbar's Back,
// Android's Back or the side menu's «Home». Tapping «Home» on Home itself is a navigation the router turns down (the
// screen is already on view); it used to leave its direction staged in Ionic's router, the next tile took it as its
// own and the outlet kept Home on view over the app it had just opened.
import { type Page, expect, test } from '@playwright/test';

import { shot } from './captures';
import { listReady } from './demo-items';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { insideTheApp, pressBack } from './system-back-helpers';

appsOnForTheFile(['email_inbox']);

const TABLET_LANDSCAPE = { width: 1280, height: 800 };
/** Desktop, tablet in portrait (the menu as a drawer) and phone. */
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

const pagesShown = (page: Page) => page.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden)');

async function homeOnView(page: Page): Promise<void> {
  await expect(page).toHaveURL(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  await expect(pagesShown(page)).toHaveCount(1);
}

/** The app at `path` is the page on view: its address, the one page the outlet shows, painted, and Home gone. */
async function appOnView(page: Page, path: string): Promise<void> {
  await expect(page).toHaveURL(`${A}${path}`);
  await expect(pagesShown(page)).toHaveCount(1);
  await expect(page.locator('ion-router-outlet > .ion-page.ion-page-invisible')).toHaveCount(0);
  await expect(page.locator('[data-testid=home-my-app]').first()).toBeHidden();
  await expect(shown(page).locator('ion-header.app-topbar [data-testid=topbar-back]')).toBeVisible();
}

/** Its tile in «My apps», after «View all apps» when the narrow Home folds the grid. */
async function tapTile(page: Page, path: string): Promise<void> {
  const tile = shown(page).locator(`[data-testid=home-my-app][href="${path}"]`);
  if (!(await tile.isVisible())) await shown(page).locator('[data-testid=home-my-apps-all]').click();
  await tile.click();
}

/** An entry of the side menu: pinned from 992 px, through the hamburger's drawer below. */
async function fromMenu(page: Page, id: 'home' | 'files'): Promise<void> {
  const entry = page.locator(`ion-menu.dash-menu [data-testid=nav-${id}]`);
  if (!(await entry.isVisible())) await shown(page).locator('ion-header.app-topbar ion-menu-button').click();
  await entry.click();
}

const topbarBack = (page: Page): Promise<void> => shown(page).locator('ion-header.app-topbar [data-testid=topbar-back]').click();

/** Opens the app from its tile, comes back Home `back`, taps the menu's «Home» on Home, and opens it again. */
async function reopenAfterMenuHome(page: Page, path: string, back: (page: Page) => Promise<void>): Promise<void> {
  await tapTile(page, path);
  await appOnView(page, path);
  await back(page);
  await homeOnView(page);
  await fromMenu(page, 'home');
  await homeOnView(page);
  await tapTile(page, path);
  await appOnView(page, path);
}

for (const size of SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`${label}: after the topbar's Back and the menu's «Home», the tile opens its app again`, async ({ page }) => {
    await page.setViewportSize(size);
    await login(page, A, '/');
    await homeOnView(page);
    await reopenAfterMenuHome(page, '/demo/items', topbarBack);
    await listReady(page);
    await page.screenshot({ path: shot(`BASE-F05-tile-reopened-${label}`) });
  });
}

test("tablet: after Android's Back and the menu's «Home», the tile opens its app again", async ({ page }) => {
  await page.setViewportSize(TABLET_LANDSCAPE);
  await login(page, A);
  await insideTheApp(page);
  await page.goto('/');
  await homeOnView(page);
  await reopenAfterMenuHome(page, '/customer/customers', pressBack);
});

test('tablet: the email inbox, opened again after a visit to Files, the topbar Back and the menu «Home»', async ({ page }) => {
  await page.setViewportSize(TABLET_LANDSCAPE);
  await login(page, A, '/');
  await homeOnView(page);
  await reopenAfterMenuHome(page, '/email_inbox/inbox', topbarBack);
  await topbarBack(page);
  await homeOnView(page);
  await fromMenu(page, 'files');
  await expect(page).toHaveURL(`${A}/files`);
  await fromMenu(page, 'home');
  await homeOnView(page);
  await reopenAfterMenuHome(page, '/email_inbox/inbox', topbarBack);
});
