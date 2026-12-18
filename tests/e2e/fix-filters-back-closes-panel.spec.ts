// flow: BASE-F05, STAFF-F01 — Android's Back on the installed app with a list's filters panel open.
// The panel is part of the list, not an Ionic overlay, and opening it adds its own entry to the history
// (`?modal=filters`). Back must close the panel and leave the list on view, as it already does with the
// «Visible columns» window (an Ionic modal, `?modal=columns`). It used to fall through to the topbar's Back, which
// leaves the screen: the list's entry and the panel's went at once and the person landed on Home.
// Tauri does not run in Playwright: system-back-helpers.ts simulates the installed app's bridge at the edge, and a
// press calls the listener the shell holds, as the app does.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { shot } from './captures';
import { openFilters } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { insideTheApp, leftTheApp, pressBack } from './system-back-helpers';

const TABLE = 'staff-members';
const LIST = `${A}/staff/members`;
const SIZES = [
  { label: 'tablet', viewport: { width: 1280, height: 800 } },
  { label: 'phone', viewport: { width: 390, height: 844 } },
] as const;

appsOnForTheFile(['staff']);

const hook = (page: Page, suffix: string): Locator => shown(page).locator(`[data-testid=${TABLE}-${suffix}]`);

/** Personal opened from its tile on Home, as the person does, so the list has Home behind it in the history. */
async function membersFromHome(page: Page): Promise<void> {
  await login(page, A);
  await saveSessionForTheSweep(page.context());
  await insideTheApp(page);
  await page.goto(`${A}/`);
  await shown(page).locator('a[data-testid=home-my-app][href*="/staff"]').click();
  await expect(page).toHaveURL(LIST);
  await expect(hook(page, 'filters-toggle')).toBeVisible();
  await untilStill(page);
}

async function stillOnTheList(page: Page): Promise<void> {
  await expect(page).toHaveURL(LIST);
  await expect(hook(page, 'filters-toggle')).toBeVisible();
  expect(await leftTheApp(page)).toBe(false);
}

for (const { label, viewport } of SIZES) {
  test.describe(label, () => {
    test.use({ viewport, hasTouch: true });

    test(`STAFF-F01 ${label}: Back with the filters panel open closes it and leaves the list`, async ({ page }) => {
      await membersFromHome(page);
      await openFilters(page, TABLE);
      await expect(page).toHaveURL(`${LIST}?modal=filters`);

      await pressBack(page);
      await stillOnTheList(page);
      await expect(hook(page, 'filters-panel')).toBeHidden();
      await page.screenshot({ path: shot(`FIX-FILTERS-BACK-CLOSES-PANEL-${label}`) });

      // Nothing open now: the next Back is the shell's, the root of an app goes Home.
      await pressBack(page);
      await expect(page).toHaveURL(`${A}/`);
    });

    test(`STAFF-F01 ${label}: Back with a box of the filters panel focused (the keyboard up) closes the panel too`, async ({ page }) => {
      await membersFromHome(page);
      await openFilters(page, TABLE);
      const field = hook(page, 'filters-panel').locator('input:not(.cloned-input)').first();
      await field.focus();
      await expect(field).toBeFocused();

      await pressBack(page);
      await stillOnTheList(page);
      await expect(hook(page, 'filters-panel')).toBeHidden();
    });

    test(`STAFF-F01 ${label}: Back with «Visible columns» open closes it and leaves the list`, async ({ page }) => {
      await membersFromHome(page);
      await hook(page, 'columns').click();
      const chooser = page.locator(`ion-modal[data-testid=${TABLE}-columns-modal]`);
      await expect(chooser).toBeVisible();
      await expect(page).toHaveURL(`${LIST}?modal=columns`);

      await pressBack(page);
      await stillOnTheList(page);
      await expect(chooser).toBeHidden();
    });
  });
}
