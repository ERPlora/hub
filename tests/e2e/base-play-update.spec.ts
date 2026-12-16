// flow: BASE-F139 (base/WORKBOOK.md) · HUB_APP-F31 (ERPlora/app, workflow/salidas-y-actualizacion.md)
// A new version of the Google Play copy, in the bell of whoever runs the business. Inside the app (its bridge stood in
// by the test, which plays Google Play's answers, as base-settings-autostart.spec.ts does) the owner is offered the
// version with «Update», it turns into the download and then into «Restart» once it is downloaded. In a browser and to
// an employee nothing is said. Each state at the three sizes.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { closeActionCenter, featureNotice, noticeButton, noticeIn, openActionCenter } from './action-center';
import { capture } from './captures';
import { login, saveSessionForTheSweep } from './login';
import { EMPLOYEE, OWNER } from './saas-sign-in';
import { A } from './stack';

const KEY = 'BASE-F139-play-update';
const OFFERED = 'New version of ERPlora: 1.1.44';
const DOWNLOADING = 'Downloading ERPlora 1.1.44';
const READY = 'ERPlora 1.1.44 is ready to install';
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

interface GooglePlay {
  state: 'none' | 'available' | 'downloading' | 'ready';
  asked: string[];
}

/** The Google Play copy's bridge in every page of `context`, with a new version to offer: the update commands answer
 *  what Google Play would, the copy says it is Google Play's, and any other command is refused, as an app without it. */
async function googlePlayApp(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const play: GooglePlay = { state: 'available', asked: [] };
    (window as unknown as { play: GooglePlay }).play = play;
    const answers: Record<string, () => unknown> = {
      device_context: () => ({ id: 'e2e-play-tablet', client_type: 'hub-mobile', platform: 'android', distribution: 'play' }),
      erplora_play_update: () => (play.state === 'none' ? { state: 'none' } : { state: play.state, version: '1.1.44' }),
      erplora_play_update_start: () => {
        play.state = 'downloading';
        return { accepted: true };
      },
      erplora_play_update_restart: () => null,
    };
    const invoke = (command: string) => {
      play.asked.push(command);
      const answer = answers[command];
      return answer ? Promise.resolve(answer()) : Promise.reject('unknown_command');
    };
    (window as unknown as { __TAURI__: unknown }).__TAURI__ = { core: { invoke } };
  });
}

const playOf = (page: Page): Promise<GooglePlay> => page.evaluate(() => (window as unknown as { play: GooglePlay }).play);

/** Google Play finished the download, and the app comes back to the foreground, where the Hub asks again. */
async function downloadFinishes(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { play: GooglePlay }).play.state = 'ready';
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

const label = (size: (typeof SIZES)[number]) => `${size.width}x${size.height}`;

test('in the Google Play app the owner updates from the bell: the version, its download and the restart', async ({ page }) => {
  await googlePlayApp(page.context());
  await login(page, A, '/', OWNER, { fresh: true });

  for (const size of SIZES) {
    await page.setViewportSize(size);
    const featured = await featureNotice(page, OFFERED);
    await expect(featured).toContainText('It downloads while you keep working and installs when you restart the app.');
    await expect(noticeButton(featured, 'Update')).toBeVisible();
    await capture(page, `${KEY}-offered-${label(size)}`);
    await closeActionCenter(page);
  }

  // The panel stays open behind Google Play's window, and the notice turns into the download there.
  const notice = await featureNotice(page, OFFERED);
  await noticeButton(notice, 'Update').click();
  await expect.poll(async () => (await playOf(page)).asked).toContain('erplora_play_update_start');
  await expect(notice).toContainText(DOWNLOADING);
  await expect(notice).toContainText('You can keep working. When it finishes, you can restart the app to install it.');
  await expect(notice.locator('ion-button')).toHaveCount(0);
  await closeActionCenter(page);

  await downloadFinishes(page);
  for (const size of SIZES) {
    await page.setViewportSize(size);
    const ready = await featureNotice(page, READY);
    await expect(ready).toContainText('Restart the app when you are not serving anyone.');
    await capture(page, `${KEY}-ready-${label(size)}`);
    await closeActionCenter(page);
  }
  const ready = await featureNotice(page, READY);
  await noticeButton(ready, 'Restart').click();
  await expect.poll(async () => (await playOf(page)).asked).toContain('erplora_play_update_restart');
});

test('an employee of the Google Play app is not told', async ({ page }) => {
  await googlePlayApp(page.context());
  await login(page, A, '/', EMPLOYEE, { fresh: true });
  await expect.poll(async () => (await playOf(page)).asked).toContain('erplora_play_update');
  const panel = await openActionCenter(page);
  await expect(noticeIn(panel, OFFERED)).toHaveCount(0);
});

test('in a browser there is no Google Play to ask', async ({ page }) => {
  await login(page, A, '/', OWNER);
  await saveSessionForTheSweep(page.context());
  const panel = await openActionCenter(page);
  await expect(noticeIn(panel, OFFERED)).toHaveCount(0);
});
