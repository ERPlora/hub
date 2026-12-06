// flow: flow-automations-list
// The title of the top bar reads in whole words on every screen and at every size: it takes two lines, broken between
// words, when one does not fit beside the buttons, and a word wider than the room they leave ends in «…», with the whole
// title in its tooltip. On a phone, in Spanish, «Automatizaciones» read «Automatizacion» with «es» under it. The owner
// of hub `a` opens Automatizaciones in Spanish and in English at the three sizes, Back and the bell on the bar: first
// its own title, then a long one written into the same bar, whose longest word does not fit on a phone. No sideways
// scroll; each size leaves its capture. Nothing is created.
import { expect, type Page, test } from '@playwright/test';

import { hostPage, signedInSpanish } from './login';
import { A } from './stack';
import { untilStill } from './still';
import { actionBell } from './action-center';
import { capturedFitting, THREE_SIZES } from './screen';
import { expectTitleInWholeWords, titleOnTheBar, topbar } from './topbar';

const KEY = 'TOPBAR-TITLE-WORDS';
const ADDRESS = '/flow/automations';

const LANGUAGES = [
  { code: 'es', title: 'Automatizaciones', long: 'Internacionalización de las automatizaciones del negocio' },
  { code: 'en', title: 'Automations', long: 'Internationalization of the automations of the business' },
] as const;

/** Writes `title` into the bar of the screen on view, as the bar would paint a screen with that title. */
async function writeTitle(page: Page, title: string): Promise<void> {
  await topbar(page)
    .locator('ion-title .topbar-title')
    .evaluate((box, words) => {
      const node = [...box.childNodes].find((child) => child.nodeType === Node.TEXT_NODE);
      if (!node) throw new Error('writeTitle(): the title has no text of its own');
      node.textContent = words;
    }, title);
}

for (const language of LANGUAGES) {
  test(`the top bar reads its title in whole words at the three sizes (${language.code})`, async ({ browser }) => {
    const { context, page } =
      language.code === 'es'
        ? await signedInSpanish(browser, THREE_SIZES[0], ADDRESS)
        : await hostPage(browser, A, { next: ADDRESS, viewport: THREE_SIZES[0] });
    try {
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language.code}`));
      for (const size of THREE_SIZES) {
        const label = `${language.code} ${size.width}x${size.height}`;
        await page.setViewportSize(size);
        await expect(topbar(page).locator('[data-testid=topbar-back]')).toBeVisible();
        await expect(actionBell(page)).toBeVisible();
        await untilStill(page);

        await expectTitleInWholeWords(page, label, language.title);
        await capturedFitting(page, `${KEY}-${language.code}-${size.width}x${size.height}`, label);
      }

      // The same bar with a long title: its long word ends in «…» on a phone, never broken over two lines.
      await page.setViewportSize(THREE_SIZES[0]);
      await writeTitle(page, language.long);
      await untilStill(page);
      const read = await titleOnTheBar(page);
      expect(read.text, 'the long title on the bar').toBe(language.long);
      expect(read.split, `${language.code}: no word of the long title broken over two lines`).toEqual([]);
      expect(read.shortened, `${language.code}: the long title does not fit on a phone`).toBe(true);
      expect(read.dots, `${language.code}: the long title ends in «…»`).toBe(true);
    } finally {
      await context.close();
    }
  });
}
