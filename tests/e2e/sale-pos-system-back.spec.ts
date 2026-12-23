// flow: SALE-F01 — Android's Back on the till of the installed app.
// The till's own layers (the ⋮ screen menu, «Open checks», the phone's check drawer) are sheets of the app, not Ionic
// overlays: they answer base's `erplora:back` (base/frontend/lib/system-back.ts), so Back closes the topmost one and
// the till stays; with nothing open, Back is the shell's (the root of an app goes Home). Tauri does not run in
// Playwright: the installed app's bridge is simulated at the edge by system-back-helpers.ts (`window.__TAURI__`, which
// keeps the listener the shell registers on the `app` plugin's `back-button`); a press calls that listener, as the app
// does. Hub, SaaS and the till are the real ones; nothing is written.
import { expect, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { login } from './login';
import { shown, THREE_SIZES as VIEWPORTS } from './page-on-view';
import { A } from './stack';
import { openTillCart } from './sale-helpers';
import { insideTheApp, leftTheApp, pressBack } from './system-back-helpers';
import { openApps } from './topbar';

/** The till of the installed app, opened cold (a link or a reload straight into it). */
async function tillInsideTheApp(page: Page): Promise<void> {
  await login(page, A);
  await insideTheApp(page);
  await page.goto('/sale/pos');
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await shown(page).locator('[data-testid^=pos-product-], [data-testid=pos-grid-empty]').first().waitFor({ state: 'visible' });
}

for (const vp of VIEWPORTS) {
  test(`SALE-F01 ${vp.label}: Back with the ⋮ screen menu open closes it and the till stays; the next Back goes Home`, async ({ page }) => {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await tillInsideTheApp(page);
    const trigger = shown(page).locator('[data-testid=pos-screen-menu]');
    await trigger.click();
    await expect(page.locator('ion-popover [data-testid=pos-fullscreen]')).toBeVisible();
    // The state a screen reader announces is the one of the native button Ionic draws inside.
    await expect(trigger.locator('button')).toHaveAttribute('aria-expanded', 'true');

    await pressBack(page);
    await expect(page).toHaveURL(`${A}/sale/pos`);
    await expect(shown(page).locator('[data-testid=pos-screen-menu-list]')).toHaveCount(0);
    await expect(trigger.locator('button')).toHaveAttribute('aria-expanded', 'false');
    await expect(shown(page).locator('[data-testid=pos-till]')).toBeVisible();
    expect(await leftTheApp(page)).toBe(false);
    await page.screenshot({ path: shot(`FIX-HUB-SALE-POS-MORE-MENU-ANDROID-BACK-GOES-HOME-${vp.label}`) });

    // Nothing of the till open: the shell's rule, the root of an app goes Home.
    await pressBack(page);
    await expect(page).toHaveURL(`${A}/`);
    await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
    expect(await leftTheApp(page)).toBe(false);
  });
}

test('SALE-F01 390: Back closes «Open checks» first, then the check drawer, and the till stays; then it goes Home', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await tillInsideTheApp(page);
  const till = shown(page).locator('[data-testid=pos-till]');
  await openTillCart(page);
  await shown(page).locator('[data-testid=pos-open-checks]').click();
  const checks = shown(page).locator('[data-testid=pos-checks]');
  await expect(checks).toBeVisible();

  await pressBack(page);
  await expect(page).toHaveURL(`${A}/sale/pos`);
  await expect(checks).toHaveCount(0);
  await expect(till).toHaveClass(/pos-till--cart-open/);

  await pressBack(page);
  await expect(till).not.toHaveClass(/pos-till--cart-open/);
  await expect(page).toHaveURL(`${A}/sale/pos`);
  expect(await leftTheApp(page)).toBe(false);

  await pressBack(page);
  await expect(page).toHaveURL(`${A}/`);
  expect(await leftTheApp(page)).toBe(false);
});

test('SALE-F01 390: a check drawer left open under another app does not take its Back: the root of that app goes Home', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await tillInsideTheApp(page);
  await openTillCart(page);
  // The ⠿ of the topbar stays in reach over the drawer; the app it opens is pushed over the till, which Ionic keeps
  // mounted under it with its drawer open.
  const sheet = await openApps(page);
  await sheet.locator('[data-testid=apps-launcher-app]:not([disabled])').filter({ hasNotText: /^\s*(Ventas|Sales|Demo)\b/ }).first().click();
  await expect(page).not.toHaveURL(/\/sale\/pos/);
  await expect(page.locator('ion-modal[data-testid=apps-launcher]:not(.overlay-hidden)')).toHaveCount(0);
  await expect(page.locator('.ion-page-hidden [data-testid=pos-till].pos-till--cart-open')).toHaveCount(1);

  await pressBack(page);
  await expect(page).toHaveURL(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
  expect(await leftTheApp(page)).toBe(false);
});
