// flow: TIP-F08, BASE-F64 — Tips › Tip pooling › «New rule» with the role of the pool it opens with and a tip-out to
// another role reads every text whole, in Spanish and in English: at the three sizes, on the narrowest phone and on a
// phone of 360 px with «Interface size» at 120 %, where the window keeps 300 px. There «Points» ended in «…» beside its
// role, and «Role that receives» beside the role that gives; the walk of every screen (screens-text-fits.spec.ts) opens
// the window with no tip-out. A screenshot at each size. Nothing is saved: «Save» is never pressed.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { openWhenFree } from './busy-page';
import { capture } from './captures';
import { appsOnForTheFile } from './local-owner-apps';
import { hostPage, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { interfaceSize } from './screen';
import { A } from './stack';
import { settled } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';
import { WINDOW } from './text-fits-windows';

appsOnForTheFile(['tip']);

const SPLIT = '/tip/split';

const SIZES = [
  { label: '1440x900', width: 1440, height: 900, zoom: 100 },
  { label: '820x1180', width: 820, height: 1180, zoom: 100 },
  { label: '375x667', width: 375, height: 667, zoom: 100 },
  { label: '320x568', width: 320, height: 568, zoom: 100 },
  { label: '360x800-120', width: 360, height: 800, zoom: 120 },
] as const;

const signedIn = (browser: Browser, language: 'es' | 'en') =>
  language === 'es' ? signedInSpanish(browser, SIZES[0], SPLIT) : hostPage(browser, A, { next: SPLIT, viewport: SIZES[0] });

/** «New rule» open on Tip pooling, drawn in Roboto as an Android phone draws it, with one line of a tip-out. */
async function ruleWithTipOut(page: Page): Promise<void> {
  await openWhenFree(page, SPLIT);
  expect(await inRoboto(page), `${SPLIT} drawn in Roboto`).toBe(true);
  await shown(page).locator('[data-testid=tip-split-rules-add]').click();
  const window = page.locator(`${WINDOW}[data-testid=tip-rule-form]`);
  await window.locator('[data-testid=tip-rule-form-add-tip-out]').click();
  await expect(window.locator('[data-testid=tip-rule-form-points-0]')).toBeVisible();
  await expect(window.locator('[data-testid=tip-rule-form-to-0]')).toBeVisible();
}

for (const language of ['es', 'en'] as const) {
  test(`TIP-F08: «New rule» with a tip-out reads every text whole at every size and with the interface at 120 %, in ${language}`, async ({
    browser,
  }) => {
    const { context, page } = await signedIn(browser, language);
    try {
      await ruleWithTipOut(page);
      for (const size of SIZES) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await interfaceSize(page, size.zoom);
        await settled(page);
        const cuts = await cutTexts(page, '', WINDOW);
        await capture(page, `tip-rule-window-${language}-${size.label}`);
        expect(cuts, `texts cut at ${size.label}`).toEqual([]);
      }
    } finally {
      await context.close();
    }
  });
}
