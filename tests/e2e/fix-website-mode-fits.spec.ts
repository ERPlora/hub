// flow: WEBSITE-F02
// In Página web › Colores, the «Page background» choice (Light, Dark and Auto) must sit whole inside its card on the
// narrowest phone the market still supports (hub#3830). At 320 px the card leaves the strip 226 px, and Ionic's 70 px
// minimum per option with its 13 px sides asked for 250: the options ran past the strip by 12 px on each side, so the
// chosen «Automático» lost the end of its box at the card's right edge. The overflow fell inside the sides of the outer
// options, which is why the measure of cut texts did not see it; here each option's box is measured against the strip
// and the card. The owner of hub `a` opens Página web in Spanish and in English, drawn in Roboto as the tablets draw it,
// and chooses Auto: at 320, 375, 820 and 1440 px the three options go in one row, each inside the strip and the card,
// each label read whole, with no sideways scroll. Each language and width leaves its capture, and the site is put back
// as it was found.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow } from './page-on-view';
import { A } from './stack';
import { untilStill } from './still';
import { inRoboto } from './text-cut';
import { ownerOnTheEditorIn, type Site, siteAsFound } from './website-helpers';

const KEY = 'FIX-WEBSITE-MODE-FITS';
const SIZES = [
  { width: 320, height: 568 },
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;
const LANGUAGES = ['es', 'en'] as const;

/** How the choice is drawn: each option's box and how far it runs past the strip and past the card (0 when inside), its
 *  label cut or not, and how far the strip itself slides sideways. */
interface DrawnChoice {
  slides: number;
  options: { text: string; top: number; pastStrip: number; pastCard: number; labelCut: number; chosen: boolean }[];
}

/** Measures the «Page background» strip, its options and the card around it. */
async function drawnChoice(page: Page): Promise<DrawnChoice> {
  return page.getByTestId('website-mode').evaluate((strip) => {
    const card = strip.closest('ion-list') ?? strip;
    const within = (inner: DOMRect, outer: DOMRect) =>
      Math.max(0, Math.round(outer.left - inner.left), Math.round(inner.right - outer.right));
    const stripBox = strip.getBoundingClientRect();
    const cardBox = card.getBoundingClientRect();
    const options = [...strip.querySelectorAll('ion-segment-button')].map((option) => {
      const box = option.getBoundingClientRect();
      const label = option.querySelector('ion-label');
      return {
        text: (option.textContent ?? '').trim(),
        top: Math.round(box.top),
        pastStrip: within(box, stripBox),
        pastCard: within(box, cardBox),
        labelCut: label ? label.scrollWidth - label.clientWidth : 0,
        chosen: option.classList.contains('segment-button-checked'),
      };
    });
    return { slides: strip.scrollWidth - strip.clientWidth, options };
  });
}

for (const lang of LANGUAGES) {
  test(`WEBSITE-F02 in ${lang}: the page background's three options fit their card, at 320, 375, 820 and 1440 px`, async ({ browser }) => {
    const { context, page } = await ownerOnTheEditorIn(browser, lang, SIZES[0]);
    const found = await api<Site>(context, A, 'GET', '/website/site');
    expect(found.status).toBe(200);
    try {
      await expect(page.getByTestId('website-editor')).toBeVisible({ timeout: 30_000 });
      expect(await inRoboto(page), 'the editor is drawn in Roboto').toBe(true);
      const strip = page.getByTestId('website-mode');
      await strip.scrollIntoViewIfNeeded();
      await strip.locator('ion-segment-button').last().click();
      await expect(page.getByTestId('website-mode-auto-hint')).toBeVisible();
      for (const size of SIZES) {
        await page.setViewportSize({ width: size.width, height: size.height });
        await expect(page.getByTestId('website-editor')).toBeVisible();
        await strip.scrollIntoViewIfNeeded();
        await untilStill(page);
        const where = `${lang} at ${size.width}`;
        const drawn = await drawnChoice(page);
        expect.soft(drawn.options.map((option) => option.chosen), `${where}: the last option is the one chosen`).toEqual([false, false, true]);
        expect.soft(new Set(drawn.options.map((option) => option.top)).size, `${where}: the three options go in one row`).toBe(1);
        expect.soft(drawn.slides, `${where}: the strip does not slide sideways`).toBeLessThanOrEqual(0);
        for (const option of drawn.options) {
          expect.soft(option.pastStrip, `${where}: «${option.text}» stays inside the strip`).toBe(0);
          expect.soft(option.pastCard, `${where}: «${option.text}» stays inside its card`).toBe(0);
          expect.soft(option.labelCut, `${where}: «${option.text}» is read whole`).toBeLessThanOrEqual(0);
        }
        expect.soft(await horizontalOverflow(page), `${where}: no sideways scroll`).toBeLessThanOrEqual(0);
        await capture(page, `${KEY}-${lang}-${size.width}`);
      }
    } finally {
      await expect(page.getByTestId('website-save-state')).toHaveText(/saved|guardad/i);
      await page.goto('about:blank');
      await siteAsFound(context, found.data);
      await context.close();
    }
  });
}
