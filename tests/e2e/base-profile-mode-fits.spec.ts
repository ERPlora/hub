// flow: BASE-F64 (hub#2642) — «My profile» › colour mode reads its three choices whole, «System (auto)» included, in
// English and in Spanish, at the three sizes and with the interface at its largest (120 %), which a person chooses on
// this same screen. A choice with no room beside the others goes to two lines between its words, never «System (au…».
import { expect, type Locator, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';
import { signedIn } from './flow-helpers';
import { THREE_SIZES } from './screen';
import { measureInOneFont } from './text-cut';

const CHOICES = { en: ['System (auto)', 'Light', 'Dark'], es: ['Sistema (auto)', 'Claro', 'Oscuro'] };

/** The choices of the segment that cannot be read whole: cut short by their box («…»), or a word of theirs split
 *  over two lines. Measured on each label by itself, in its own pixels: the interface's zoom scales the page's
 *  coordinates but not an element's own widths, so comparing the two would see cuts that are not there. */
async function unread(segment: Locator): Promise<string[]> {
  return segment.locator('ion-label').evaluateAll((labels) =>
    labels.flatMap((label) => {
      const text = (label.textContent ?? '').trim();
      if (label.scrollWidth > label.clientWidth + 1) return [`«${text}» cut short`];
      const node = label.firstChild;
      if (!node) return [];
      const range = document.createRange();
      return [...text.matchAll(/\S+/g)].flatMap((word) => {
        range.setStart(node, word.index ?? 0);
        range.setEnd(node, (word.index ?? 0) + word[0].length);
        const lines = new Set([...range.getClientRects()].filter((rect) => rect.width > 0.5).map((rect) => Math.round(rect.top))).size;
        return lines > 1 ? [`«${word[0]}» of «${text}» split over ${lines} lines`] : [];
      });
    }),
  );
}

/** Sets the owner's interface scale as the screen's slider does. */
async function scaleTo(context: Parameters<typeof api>[0], scale: number): Promise<void> {
  const saved = await api(context, A, 'POST', '/me/preferences', { ui_scale: scale });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

for (const language of ['en', 'es'] as const) {
  test(`«My profile» in ${language}: the colour mode reads every choice whole at the three sizes, at 100 % and at 120 %`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/profile', { width: 1440, height: 900 });
    try {
      await measureInOneFont(context);
      if (language === 'es') await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
      for (const scale of [100, 120]) {
        await scaleTo(context, scale);
        await page.goto(`${A}/profile`);
        const mode = shown(page).getByTestId('profile-mode');
        await expect(mode).toContainText(CHOICES[language][0]);
        for (const size of THREE_SIZES) {
          const where = `${scale} % at ${size.width}x${size.height}`;
          await page.setViewportSize(size);
          await settled(page);
          await mode.scrollIntoViewIfNeeded();
          await capture(page, `APP-BASE-BASE-F64-colour-mode-${language}-${scale}-${size.width}x${size.height}`);
          expect.soft(await unread(mode), where).toEqual([]);
        }
      }
    } finally {
      await scaleTo(context, 100);
      await context.close();
    }
  });
}
