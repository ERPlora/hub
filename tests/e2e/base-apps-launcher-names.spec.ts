// flow: BASE-F05 — the «My apps» sheet of the bar, in Spanish, with Automations on: «Automatizaciones», the longest
// word of the apps' Spanish names, reads whole at every size, desktop, tablet in both orientations and phone: where it
// is wider than its tile, it goes on under a hyphen at one of its syllables. The whole name stays the tile's title and
// accessible name. Every app's name, in both languages, is the walk's of every screen (screens-text-fits.spec.ts).
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow } from './page-on-view';
import { A } from './stack';
import { inRoboto, measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';
import { openApps } from './topbar';

const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1280', width: 1280, height: 800 },
  { label: '1120', width: 1120, height: 700 },
  { label: '834', width: 834, height: 1194 },
  { label: '700', width: 700, height: 1120 },
  { label: '375', width: 375, height: 667 },
] as const;
const LONGEST = 'Automatizaciones';

let context: BrowserContext;
let page: Page;
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/'));
  await saveSessionForTheSweep(context);
  await turnOnMissing(context, A, ['flow'], turnedOn);
  await measureInOneFont(context);
  await page.reload();
  expect(await inRoboto(page), 'measured in Roboto').toBe(true);
});

test.afterAll(async () => {
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('BASE-F05: the sheet reads an app name wider than its tile whole, broken at a syllable with a hyphen', async () => {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    const sheet = await openApps(page);
    const tile = sheet.locator('[data-testid=apps-launcher-app]', { hasText: LONGEST });
    const name = tile.locator('.apps-launcher-name');
    await expect(tile).toHaveAttribute('title', LONGEST);
    await expect(tile).toHaveAttribute('aria-label', LONGEST);
    await expect(name).toHaveText(LONGEST);
    await expect.poll(() => cutTexts(page, '', '[data-testid=apps-launcher]'), { message: `names cut at ${size.label}` }).toEqual([]);
    expect(await horizontalOverflow(page), `no sideways scroll at ${size.label}`).toBeLessThanOrEqual(0);
    await tile.scrollIntoViewIfNeeded();
    await capture(page, `BASE-F05-apps-launcher-names-${size.label}`);
    await sheet.locator('[data-testid=apps-launcher-close]').click();
    await expect(sheet).toBeHidden();
  }
});
