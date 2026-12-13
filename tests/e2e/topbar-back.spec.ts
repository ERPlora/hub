// The topbar's Back (BASE-F05): Ionic's arrow, icon only, at the left end of the bar on every screen but Home, at the
// three sizes, with the menu's door beside it. It goes back to the screen the person came down from; reached sideways
// (the side menu, «My apps», a link), to the screen it hangs from — Home from the root of an app — without leaving a
// second copy of that screen in the history. On the Automations editor it asks first when something is unsaved.
import { type Page, expect, test } from '@playwright/test';

import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { createItem, listReady } from './demo-items';
import { openApps } from './topbar';

function bar(page: Page) {
  const header = shown(page).locator('ion-header.app-topbar');
  return {
    back: header.locator('[data-testid=topbar-back]'),
    drawer: header.locator('ion-menu-button'),
    rail: header.locator('[data-testid=topbar-rail]'),
    title: header.locator('ion-title'),
  };
}

/** The entry below this one in the browser's history, as vue-router keeps it. */
const entryBelow = (page: Page): Promise<string | null> => page.evaluate(() => window.history.state?.back ?? null);

const homeShown = async (page: Page): Promise<void> => {
  await expect(page).toHaveURL(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
};

test('BASE-F05: Back at the left end of every screen but Home, the menu door beside it, at the three sizes', async ({ page, context }) => {
  await login(page, A);
  await saveSessionForTheSweep(context);
  const item = await createItem(context, A, `Back ${Date.now().toString(36)}`);
  for (const vp of THREE_SIZES) {
    await page.setViewportSize(vp);
    for (const path of ['/customer/customers', '/settings', `/demo/items/${item.id}`]) {
      await page.goto(path);
      const { back, drawer, rail, title } = bar(page);
      await expect(back, `${vp.label} ${path}`).toBeVisible();
      await expect(back).toHaveAttribute('title', 'Back');
      await expect(back.getByRole('button', { name: 'Back' })).toBeVisible();
      const door = vp.width >= 992 ? rail : drawer;
      await expect(door).toBeVisible();
      const [arrow, beside, heading] = [(await back.boundingBox())!, (await door.boundingBox())!, (await title.boundingBox())!];
      expect(arrow.x, `${vp.label} ${path}: the arrow first`).toBeLessThan(beside.x);
      // As big a target as the bar's other icon buttons (the rail toggle, the end's): Ionic's iOS arrow is 24 px wide.
      expect([arrow.width, arrow.height], `${vp.label} ${path}: its target`).toEqual([38, 40]);
      expect(arrow.x + arrow.width, `${vp.label} ${path}: clear of the title`).toBeLessThanOrEqual(heading.x + 1);
      if (path === '/customer/customers') await capture(page, `TOPBAR-BACK-${vp.label}`);
    }
    await page.goto('/');
    await homeShown(page);
    await expect(bar(page).back, `${vp.label}: Home`).toHaveCount(0);
  }
});

test('from the side menu, Back goes Home without stacking a second Home', async ({ page }) => {
  await page.setViewportSize(THREE_SIZES[2]);
  await login(page, A, '/');
  await homeShown(page);
  await page.locator('ion-menu.dash-menu [data-testid=nav-settings]').click();
  await expect(page).toHaveURL(`${A}/settings`);
  expect(await entryBelow(page)).toBe('/');
  await bar(page).back.click();
  await homeShown(page);
  expect(await entryBelow(page), 'the Home it came from, not a copy of it').not.toBe('/');
});

test('from «My apps» in another app, Back goes Home, not to the app it came from', async ({ page }) => {
  await login(page, A);
  await page.goto('/demo/items');
  await listReady(page);
  const sheet = await openApps(page);
  await sheet.locator('[data-testid=apps-launcher-app]', { hasText: /^\s*Customers\s*$/ }).click();
  await expect(page).toHaveURL(`${A}/customer/customers`);
  await bar(page).back.click();
  await homeShown(page);
});

test('a link straight to a detail: Back goes to its list in place of the detail', async ({ page, context }) => {
  await login(page, A);
  const item = await createItem(context, A, `Back link ${Date.now().toString(36)}`);
  await page.goto(`/demo/items/${item.id}`);
  await expect(shown(page).locator('[data-testid=demo-detail-status]')).toBeVisible();
  const entries = await page.evaluate(() => window.history.length);
  await bar(page).back.click();
  await expect(page).toHaveURL(`${A}/demo/items`);
  await listReady(page);
  expect(await page.evaluate(() => window.history.length)).toBe(entries);
});

test('FLOW-F14: on the Automations editor, Back asks first with something unsaved, and goes at once without', async ({ page }) => {
  await login(page, A);
  await page.goto('/flow/automations/new');
  const name = shown(page).locator('[data-testid=flow-editor-name] input');
  await expect(name).toBeVisible();
  await bar(page).back.click();
  await expect(page).toHaveURL(`${A}/flow/automations`);
  await expect(shown(page).locator('[data-testid=flow-new]')).toBeVisible();

  await shown(page).locator('[data-testid=flow-new]').click();
  await expect(page).toHaveURL(`${A}/flow/automations/new`);
  await name.fill('Unsaved by Back');
  await bar(page).back.click();
  const ask = page.locator('.ep-confirm-dialog').last();
  await expect(ask).toContainText('Discard changes?');
  await capture(page, 'TOPBAR-BACK-flow-ask');
  await ask.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.locator('.ep-confirm-dialog:visible')).toHaveCount(0);
  await expect(page).toHaveURL(`${A}/flow/automations/new`);
  await expect(name).toHaveValue('Unsaved by Back');

  await bar(page).back.click();
  await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: 'Discard changes' }).click();
  await expect(page).toHaveURL(`${A}/flow/automations`);
  await expect(shown(page).locator('[data-testid=flow-new]')).toBeVisible();
  await expect(page.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden)')).toHaveCount(1);
});

// A Back the person called off must leave nothing behind: had the screen started going back before asking, Ionic would
// keep that «going back» and open the next screen as if returning to it (from the wrong side, without its way back).
test('FLOW-F14: after «Keep editing», the next screen opens forward, as any other', async ({ page }) => {
  await login(page, A);
  await page.goto('/flow/automations');
  await shown(page).locator('[data-testid=flow-new]').click();
  await expect(page).toHaveURL(`${A}/flow/automations/new`);
  await shown(page).locator('[data-testid=flow-editor-name] input').fill('Called-off Back');
  await bar(page).back.click();
  await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.locator('.ep-confirm-dialog:visible')).toHaveCount(0);

  const sheet = await openApps(page);
  await sheet.locator('[data-testid=apps-launcher-app]', { hasText: /^\s*Customers\s*$/ }).click();
  await page.locator('.ep-confirm-dialog').last().getByRole('button', { name: 'Discard changes' }).click();
  await expect(page).toHaveURL(`${A}/customer/customers`);
  await expect(page.locator('ion-router-outlet > .ion-page:not(.ion-page-hidden)')).toHaveCount(1);
  await expect(shown(page)).toHaveClass(/\bcan-go-back\b/);
});
