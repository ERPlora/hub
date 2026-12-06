// flow: BASE-F133 (base/WORKBOOK.md) · HUB_APP-F08 (ERPlora/app, workflow/permisos-y-avisos.md)
// System › «Usage and plan» inside the Android app, after «Not now» to «Let us keep you posted», in a business with
// Appointments: «Los avisos están desactivados» with «Activar los avisos»; Android no longer asks, so the card offers
// «Abrir los ajustes», which opens the app's page in the device settings; turned on there, coming back to the app
// takes the card away. In a browser there is no card. Tauri does not run in Playwright: the app's bridge is stood in
// by the test, which keeps Android's answer; Hub, live stream and database are real. Each state at the three sizes.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { A } from './stack';

const KEY = 'BASE-F133-device-notices';
const CARD = '[data-testid="system-device-notices"]';
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

interface Android {
  allowed: boolean;
  asked: string[];
}

/** The Android app's bridge in every page of `context`, with the notices refused and our question already answered
 *  «Not now»; asking again does not change Android's answer, as when it no longer shows its dialog. */
async function androidApp(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const android: Android = { allowed: false, asked: [] };
    (window as unknown as { android: Android }).android = android;
    localStorage.setItem('erplora.notifications.primerAnswered', '1');
    const status = () => ({ 'android.permission.POST_NOTIFICATIONS': android.allowed });
    const invoke = (command: string) => {
      android.asked.push(command);
      if (command.endsWith('|check_permissions') || command.endsWith('|request_permissions')) {
        return Promise.resolve(status());
      }
      return Promise.resolve(null);
    };
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke } };
  });
}

const androidOf = (page: Page): Promise<Android> => page.evaluate(() => (window as unknown as { android: Android }).android);
const label = (size: (typeof SIZES)[number]) => `${size.width}x${size.height}`;

let context: BrowserContext;
let page: Page;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await signedInSpanish(browser, SIZES[0], '/system'));
  await saveSessionForTheSweep(context);
  await turnOnMissing(context, A, ['appointment'], turnedOn);
});

test.afterAll(async () => {
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

async function systemAt(size: (typeof SIZES)[number]): Promise<void> {
  await page.setViewportSize(size);
  await expect(shown(page).getByTestId('system-usage-row-devices')).toBeVisible();
}

test('in a browser System has no card about the notices of the device', async () => {
  await page.goto(`${A}/system`);
  await systemAt(SIZES[0]);
  await expect(page.locator(CARD)).toHaveCount(0);
});

test('inside the Android app the refused notices are turned back on from System', async () => {
  await androidApp(context);
  await page.goto(`${A}/system`);
  const card = shown(page).locator(CARD);
  await expect(card).toContainText('Los avisos están desactivados');
  await expect(card).toContainText('Este dispositivo no te avisará cuando algo necesite tu atención');
  for (const size of SIZES) {
    await systemAt(size);
    await card.scrollIntoViewIfNeeded();
    await capture(page, `${KEY}-off-${label(size)}`);
  }

  await card.getByTestId('system-device-notices-turn-on').click();
  await expect(card.getByTestId('system-device-notices-hint')).toHaveText(
    'Tu dispositivo ya no vuelve a preguntar: actívalos en sus ajustes.',
  );
  expect((await androidOf(page)).asked).toContain('plugin:erplora-android|request_permissions');
  for (const size of [...SIZES].reverse()) {
    await systemAt(size);
    await card.scrollIntoViewIfNeeded();
    await capture(page, `${KEY}-settings-${label(size)}`);
  }

  await card.getByTestId('system-device-notices-open-settings').click();
  await expect.poll(async () => (await androidOf(page)).asked).toContain('plugin:erplora-android|open_app_settings');

  await page.evaluate(() => {
    (window as unknown as { android: Android }).android.allowed = true;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator(CARD)).toHaveCount(0);
  await expect(page.getByText('Listo: este dispositivo te avisará cuando algo necesite tu atención.')).toBeVisible();
});
