// flow: ninguno — producto: the screenshots of the Google Play listing, taken on demand, never in a normal run
// The Google Play listing's screenshots, in Spanish (hub `a`) and English (hub `b`), for a phone upright and a 7-inch and
// a 10-inch tablet lying down (play-store-devices.ts), each as the installed Android app: its user agent makes the Hub
// paint its in-app rules. The business is the restaurant of play-store-business.ts, filled through the apps' own API
// (play-store-seed.ts) with only a restaurant's apps on, in the light theme. Each picture goes to
// `$PLAY_SHOTS_DIR/<lang>/<device>/<NN>-<screen>.png` and is checked against Play's rules. It leaves its data in the
// stack: run it alone, on a stack of its own (README, «Las capturas de Google Play»).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

import { type Browser, type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { RESTAURANT_APPS, type Showcase, SHOWCASES } from './play-store-business';
import { appUserAgent, PLAY_DEVICES, type PlayDevice, pixelsOf, pngFacts, shotFile } from './play-store-devices';
import { screensOf, type Where } from './play-store-screens';
import { ownTeam, registerShowcase, seedShowcase } from './play-store-seed';
import { A, B } from './stack';

const OUT = process.env.PLAY_SHOTS_DIR ?? '';

test.skip(!OUT, 'Takes the Google Play screenshots only when asked: PLAY_SHOTS_DIR=<folder>.');

/** Apps' own command on one app (`/apps/enable` or `/apps/disable`), and its answer's status. */
type AppCommand = (app: string) => Promise<number>;

/** A device's browser as the installed app on it, signed in as the owner, in the showcase's language. */
async function onDevice(browser: Browser, origin: string, showcase: Showcase, device: PlayDevice): Promise<Where> {
  const context = await browser.newContext({
    baseURL: origin,
    viewport: device.viewport,
    deviceScaleFactor: device.scale,
    isMobile: true,
    hasTouch: true,
    colorScheme: 'light',
    locale: showcase.lang,
    userAgent: appUserAgent(device, browser.version()),
  });
  const page = await context.newPage();
  await login(page, origin, '/');
  await context.addCookies([{ name: 'django_language', value: showcase.lang, domain: new URL(origin).hostname, path: '/' }]);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${showcase.lang}`));
  await expect(page.locator('html'), 'the Hub takes it for the installed app').toHaveAttribute('data-surface', 'mobile');
  return { page, context, origin, showcase, device };
}

/** Only a restaurant's apps on: the others off, round after round while some still need another one first (409), and
 *  the restaurant's on. */
async function onlyRestaurantApps(owner: BrowserContext, origin: string, turnOff: AppCommand, turnOn: AppCommand): Promise<void> {
  const keep = new Set<string>(RESTAURANT_APPS);
  const others = async () =>
    (await api<{ apps: { id: string; state: string }[] }>(owner, origin, 'GET', '/apps')).data.apps
      .filter((app) => app.state === 'on' && !keep.has(app.id))
      .map((app) => app.id);
  let left = await others();
  for (let round = 0; left.length > 0 && round < 5; round++) {
    for (const app of left) expect([200, 409], `turn off ${app}`).toContain(await turnOff(app));
    left = await others();
  }
  expect(left, 'apps a restaurant does not use, still on').toEqual([]);
  for (const app of RESTAURANT_APPS) expect(await turnOn(app), `turn on ${app}`).toBe(200);
}

/** The picture of what `where` shows, written where Play's listing takes it, once it keeps Play's rules. */
async function shoot(where: Where, position: number, slug: string): Promise<void> {
  const file = shotFile(OUT, where.showcase.lang, where.device, position, slug);
  const png = await capture(where.page, `play-${where.showcase.lang}-${where.device.key}-${slug}`);
  expect(pngFacts(png), file).toEqual({ ...pixelsOf(where.device), alpha: false });
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, png);
}

for (const showcase of SHOWCASES) {
  test(`the Google Play screenshots in ${showcase.lang}`, async ({ browser }) => {
    test.setTimeout(40 * 60_000);
    const origin = showcase.slug === 'a' ? A : B;
    const owner = await browser.newContext({ baseURL: origin });
    await login(await owner.newPage(), origin, '/');
    const command = (path: string) => async (app: string) => (await api(owner, origin, 'POST', path, { app })).status;
    const [turnOff, turnOn] = [command('/apps/disable'), command('/apps/enable')];
    await registerShowcase(showcase);
    await ownTeam(browser, owner, origin, showcase);
    await seedShowcase(owner, origin, showcase);
    await onlyRestaurantApps(owner, origin, turnOff, turnOn);
    await owner.close();
    for (const device of PLAY_DEVICES) {
      const where = await onDevice(browser, origin, showcase, device);
      for (const { screen, position } of screensOf(device.key)) {
        await screen.show(where);
        await shoot(where, position, screen.slug);
      }
      await where.context.close();
    }
  });
}
