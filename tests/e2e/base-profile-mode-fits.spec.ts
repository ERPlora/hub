// flow: BASE-F64 (hub#2642) — «My profile» › colour mode reads its three choices whole, «System (auto)» included, in
// English and in Spanish, at the three sizes and on a phone of 360, with the interface at 100 % and at its largest
// (120 %), which a person chooses on this same screen. A choice with no room beside the others goes to the next row or
// to two lines between its words, never «System (au…» nor a word split: measured as the walk of every screen measures.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { shown } from './page-on-view';
import { A } from './stack';
import { settled } from './still';
import { signedIn } from './flow-helpers';
import { rememberInterfaceSize, THREE_SIZES } from './screen';
import { measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';

const CHOICES = { en: ['System (auto)', 'Light', 'Dark'], es: ['Sistema (auto)', 'Claro', 'Oscuro'] };

/** The commonest Android phone, where «Sistema (auto)» read «Sist… (aut…)» with the interface at 120 %. */
const SIZES = [...THREE_SIZES, { width: 360, height: 640 }];

for (const language of ['en', 'es'] as const) {
  test(`«My profile» in ${language}: the colour mode reads every choice whole at the three sizes and at 360, at 100 % and at 120 %`, async ({ browser }) => {
    const { context, page } = await signedIn(browser, '/profile', { width: 1440, height: 900 });
    try {
      await measureInOneFont(context);
      if (language === 'es') await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
      for (const scale of [100, 120]) {
        await rememberInterfaceSize(page, scale);
        await page.goto(`${A}/profile`);
        const mode = shown(page).getByTestId('profile-mode');
        await expect(mode).toContainText(CHOICES[language][0]);
        for (const size of SIZES) {
          const where = `${scale} % at ${size.width}x${size.height}`;
          await page.setViewportSize(size);
          await settled(page);
          await mode.scrollIntoViewIfNeeded();
          await capture(page, `APP-BASE-BASE-F64-colour-mode-${language}-${scale}-${size.width}x${size.height}`);
          await expect(mode.getByRole('button')).toHaveCount(3);
          expect.soft(await cutTexts(page, '', '.ion-page:not(.ion-page-hidden) [data-testid=profile-mode]'), where).toEqual([]);
        }
      }
    } finally {
      await context.close();
    }
  });
}
