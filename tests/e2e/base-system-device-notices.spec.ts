// flow: BASE-F133 (base/WORKBOOK.md) · HUB_APP-F08 (ERPlora/app, workflow/permisos-y-avisos.md)
// System › «Usage and plan» in the installed app on Android, after a «Not now» to «Let us keep you posted»: «Notices on
// this device» says they are off, «Turn on notices» asks Android again (here it no longer shows its dialog, as after
// two refusals), «Open the settings» opens the app's page in the system settings and, back in the app with them turned
// on there, the card says they are on. In a browser there is nothing to turn on and no card. Tauri does not run in
// Playwright: only the app's bridge is simulated (`nativeApp`); the Hub and its stream are the real ones. Each state
// leaves its capture `hub2752-<state>-<width>` once nothing scrolls sideways.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { nativeApp } from './device-notice-helpers';
import { A, hostPage, signedInSpanish, testid } from './helpers';
import { settledCapture } from './screen';

const VIEWPORTS = {
  1440: { width: 1440, height: 900 },
  820: { width: 820, height: 1180 },
  375: { width: 375, height: 667 },
} as const;

/** Where the device remembers the answer to our first question; a «Not now» leaves it set. */
const PRIMER_ANSWERED = 'erplora.notifications.primerAnswered';
const NOTIFICATIONS = 'android.permission.POST_NOTIFICATIONS';

type Viewport = (typeof VIEWPORTS)[keyof typeof VIEWPORTS];

/** The owner of `a` in System, inside the Android app whose notices are off after a «Not now». */
async function androidAfterNotNow(browser: Browser, viewport: Viewport, spanish = false) {
  const { context, page } = spanish
    ? await signedInSpanish(browser, viewport, '/system')
    : await hostPage(browser, A, { viewport, next: '/system' });
  await context.addInitScript(nativeApp, { notices: false });
  await context.addInitScript((key) => localStorage.setItem(key, '1'), PRIMER_ANSWERED);
  await page.reload();
  // The whole tab loaded, so each capture shows the card where a person sees it.
  await expect(testid(page, 'system-usage-information-heading')).toBeVisible();
  return { context, page };
}

/** The arguments of each call the page made to the app's `command`. */
const asked = (page: Page, command: string): Promise<unknown[]> =>
  page.evaluate(
    (name) =>
      ((window as unknown as { __asked: [string, unknown][] }).__asked ?? [])
        .filter(([sent]) => sent === name)
        .map(([, args]) => args),
    command,
  );

test.describe.configure({ mode: 'serial' });

for (const [label, viewport] of Object.entries(VIEWPORTS)) {
  test(`BASE-F133 — the notices of this device, turned back on from System at ${label}`, async ({ browser }) => {
    const { context, page } = await androidAfterNotNow(browser, viewport);
    try {
      await expect(testid(page, 'system-device-notices-state')).toContainText(
        'Notices are off: this device cannot warn you when something needs your attention.',
      );
      await testid(page, 'system-device-notices').scrollIntoViewIfNeeded();
      await settledCapture(page, `hub2752-off-${label}`);

      // Android no longer shows its dialog: they stay off, and what is left is the app's page in the system settings.
      await testid(page, 'system-device-notices-turn-on').click();
      await expect(testid(page, 'system-device-notices-still-off')).toHaveText(
        "They are still off. Turn them on in ERPlora's page of your device's settings.",
      );
      expect(await asked(page, 'plugin:erplora-android|request_permissions')).toEqual([{ permissions: [NOTIFICATIONS] }]);
      await settledCapture(page, `hub2752-still-off-${label}`);

      await testid(page, 'system-device-notices-open-settings').click();
      await expect.poll(() => asked(page, 'plugin:erplora-android|open_app_settings')).toHaveLength(1);

      // Turned on there, and back in the app.
      await page.evaluate(() => {
        (window as unknown as { __notices: boolean }).__notices = true;
        document.dispatchEvent(new Event('visibilitychange'));
      });
      await expect(testid(page, 'system-device-notices-state')).toContainText('Notices are on');
      await expect(testid(page, 'system-device-notices-open-settings')).toHaveCount(0);
      await settledCapture(page, `hub2752-on-${label}`);
    } finally {
      await context.close();
    }
  });
}

test('BASE-F133 — in Spanish, «Los avisos están desactivados» with «Activar los avisos»', async ({ browser }) => {
  const { context, page } = await androidAfterNotNow(browser, VIEWPORTS[820], true);
  try {
    await expect(testid(page, 'system-device-notices-state')).toContainText('Los avisos están desactivados');
    await expect(testid(page, 'system-device-notices-turn-on')).toHaveText('Activar los avisos');
    await testid(page, 'system-device-notices').scrollIntoViewIfNeeded();
    await settledCapture(page, 'hub2752-off-es-820');
  } finally {
    await context.close();
  }
});

test('BASE-F133 — in a browser System has no notices of this device', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { viewport: VIEWPORTS[1440], next: '/system' });
  try {
    await expect(testid(page, 'tab-usage')).toHaveClass(/segment-button-checked/);
    await expect(testid(page, 'system-usage-information-heading')).toBeVisible();
    await expect(testid(page, 'system-device-notices')).toHaveCount(0);
  } finally {
    await context.close();
  }
});
