// Every page of the e2e's measures of a text (text-cut.ts) drawn in Roboto, the font of the Android tablets, whatever the
// machine that runs them has.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

import type { BrowserContext, Frame, Page } from '@playwright/test';

/** Roboto's Latin letters, every weight: the font the Android tablets draw the Hub in, taken from the package and not
 *  from the machine, whose fonts and their settings differ from one machine to the next. */
const ROBOTO = readFileSync(createRequire(import.meta.url).resolve('@fontsource-variable/roboto/files/roboto-latin-wght-normal.woff2')).toString(
  'base64',
);

/** Runs in the page: Roboto among its fonts, once, and the Hub's font pinned to it. A page whose own font names Roboto
 *  first among those a tablet lacks, such as the website's, draws in it too. */
function drawInRoboto(woff2: string): void {
  if (![...document.fonts].some((face) => face.family === 'Roboto')) {
    const face = new FontFace('Roboto', `url(data:font/woff2;base64,${woff2})`, { weight: '100 900' });
    document.fonts.add(face);
    face.load().catch(() => undefined);
  }
  const pin = (): void => {
    document.documentElement?.style.setProperty('--ion-font-family', 'Roboto, sans-serif');
    // A notice (InlineFeedback) reads its font from --ep-font, which the Hub leaves to the system's.
    document.documentElement?.style.setProperty('--ep-font', 'Roboto, sans-serif');
  };
  pin();
  document.addEventListener('DOMContentLoaded', pin);
}

/** Draws every page and frame of `context` in Roboto, as a tablet does, also after a page reloads itself. */
export async function measureInOneFont(context: BrowserContext): Promise<void> {
  await context.addInitScript(drawInRoboto, ROBOTO);
}

/** Draws the page on view in Roboto now (once its fonts settle a list measures its columns again), and says whether
 *  Roboto loaded: a page that refused it would be measured in another font. */
export async function inRoboto(page: Page | Frame): Promise<boolean> {
  await page.evaluate(drawInRoboto, ROBOTO);
  return page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some((face) => face.family === 'Roboto' && face.status === 'loaded');
  });
}
