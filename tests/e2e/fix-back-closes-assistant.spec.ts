// flow: BASE-F05, BASE-F92 — Android's Back on the installed app with the assistant's panel open.
// The panel is neither an Ionic overlay nor part of a screen, so a press fell through it: on Home it sent the app to the
// background, and on another screen it went back with the panel still open on top. Back must close the panel and leave
// the screen as it was; the next press, with no panel, is the usual one.
// Tauri does not run in Playwright: system-back-helpers.ts simulates the installed app's bridge at the edge, and a
// press calls the listener the shell holds, as the app does.
import { expect, type Page, test } from '@playwright/test';

import { captureStill, panel } from './assistant-panel';
import { appsOnForTheFile } from './local-owner-apps';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { A } from './stack';
import { insideTheApp, leftTheApp, pressBack } from './system-back-helpers';
import { openAssistant, topbarMore, topbarMoreMenu } from './topbar';

const SALES = `${A}/sale/sales`;
const [, TABLET] = FLEET_SIZES;

appsOnForTheFile(['sale']);
test.use({ hasTouch: true });

type Size = (typeof FLEET_SIZES)[number];
const named = ({ width, height }: Size): string => `${width}x${height}`;

async function homeInTheApp(page: Page, size: Size): Promise<void> {
  await page.setViewportSize(size);
  await login(page, A);
  await saveSessionForTheSweep(page.context());
  await insideTheApp(page);
  await page.goto(`${A}/`);
  await expect(shown(page).locator('[data-testid=home-my-app]').first()).toBeVisible();
}

async function panelClosedOn(page: Page, url: string): Promise<void> {
  await expect(panel(page)).toHaveAttribute('data-open', 'false');
  await expect(panel(page)).toBeHidden();
  await expect(page).toHaveURL(url);
  expect(await leftTheApp(page)).toBe(false);
}

for (const size of FLEET_SIZES) {
  test(`BASE-F92 ${named(size)}: on Home, Back with the assistant open closes it; the next one leaves the app`, async ({ page }) => {
    await homeInTheApp(page, size);
    await openAssistant(page);
    await captureStill(page, `FIX-BACK-CLOSES-ASSISTANT-home-open-${named(size)}`);

    await pressBack(page);
    await panelClosedOn(page, `${A}/`);
    await captureStill(page, `FIX-BACK-CLOSES-ASSISTANT-home-closed-${named(size)}`);

    await pressBack(page);
    await expect.poll(() => leftTheApp(page)).toBe(true);
  });

  test(`BASE-F92 ${named(size)}: on Sales, Back with the assistant open closes it and stays; the next one goes back`, async ({ page }) => {
    await homeInTheApp(page, size);
    await page.goto(SALES);
    await expect(shown(page).locator('[data-testid=topbar-back]')).toBeVisible();
    // The list has arrived, with sales or with none: the captures show the screen, not its loading rows.
    await expect(shown(page).locator('[data-testid=sales-table-row], [data-testid=sales-empty]').first()).toBeVisible();
    await openAssistant(page);

    await pressBack(page);
    await panelClosedOn(page, SALES);
    await captureStill(page, `FIX-BACK-CLOSES-ASSISTANT-sales-closed-${named(size)}`);

    await pressBack(page);
    await expect(page).toHaveURL(`${A}/`);
  });
}

test('BASE-F92: with the bar\'s «⋮» open beside the panel, Back closes the menu, then the panel', async ({ page }) => {
  await homeInTheApp(page, TABLET);
  await openAssistant(page);
  await topbarMore(page).click();
  await expect(topbarMoreMenu(page)).toBeVisible();

  await pressBack(page);
  await expect(topbarMoreMenu(page)).toBeHidden();
  await expect(panel(page)).toHaveAttribute('data-open', 'true');

  await pressBack(page);
  await panelClosedOn(page, `${A}/`);
});
