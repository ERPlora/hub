// flow: SALE-F01, SALE-F38 — a hair salon's till, in English and in Spanish, at the three sizes: «All», «Services» and
// the template's retail category («Productos de venta», "Retail products") read whole in the category strip, and when
// the strip does not fit, its hidden end fades from the first paint, before anything moves it (hub#2409). Captures
// `HUB-2409-<language>-<width>`. The categories this file creates are deleted after it.
// What reads whole is measured as on every screen (text-cut.ts), in one font: the system font of each machine
// overflows the strip's tight lines by a different amount. In that font a name holds its letters in its box, so a name
// past its box has lost some (the tail of a «p», an accent), which the common measure lets go up to a third of a line.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { asOwnerAtTheTill, restoreDrawer, tillIn } from './sale-helpers';
import { measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';

const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1280, height: 720 },
] as const;
const LANGUAGES = ['en', 'es'] as const;
/** The retail category of the hair salon template, in each of its languages. */
const RETAIL = ['Productos de venta', 'Retail products'];
/** One more, so the strip never fits beside the check at 1280: the four others alone do. */
const CATEGORIES = [...RETAIL, 'Champús y tratamientos'];
const made: string[] = [];

function forget(): void {
  psql(`delete from inventory_category where name in (${CATEGORIES.map((name) => `'${name}'`).join(', ')})`);
}

test.beforeAll(({ browser }) =>
  asOwnerAtTheTill(browser, async (context) => {
    await turnOn(context, A, 'service');
    forget();
    for (const name of CATEGORIES) {
      const res = await api<{ id: string }>(context, A, 'POST', '/inventory/categories', { name, order: 1 });
      expect(res.status, name).toBe(201);
      made.push(res.data.id);
    }
  }),
);

test.afterAll(() => {
  forget();
  restoreDrawer();
});

/** The till freshly opened at `size`, in `language`, with the categories of this file in its strip. */
async function tillAt(browser: Browser, language: string, size: { width: number; height: number }): Promise<Page> {
  const context = await browser.newContext({ baseURL: A, viewport: size, locale: language });
  await measureInOneFont(context);
  const page = await context.newPage();
  await tillIn(page, context, language);
  await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language}`));
  await expect(shown(page).locator('[data-testid=pos-category-services]')).toBeVisible();
  for (const id of made) await expect(shown(page).locator(`[data-testid=pos-category-${id}]`)).toBeVisible();
  return page;
}

/** The texts of the strip on view that a person cannot read whole. */
const cutInStrip = (page: Page) => cutTexts(page, '', '.ion-page:not(.ion-page-hidden) .pos-cats');

/** The strip as painted, untouched: the names past their box, whether it hides categories and whether it fades. */
function strip(page: Page): Promise<{ past: string[]; hides: boolean; fades: boolean }> {
  return shown(page)
    .locator('.pos-cats')
    .evaluate((el) => {
      const style = getComputedStyle(el);
      const mask = style.getPropertyValue('mask-image') || style.getPropertyValue('-webkit-mask-image') || 'none';
      const past = [...el.querySelectorAll<HTMLElement>('.pos-cat__name')]
        .filter((name) => name.scrollWidth > name.clientWidth + 1 || name.scrollHeight > name.clientHeight + 1)
        .map((name) => name.textContent?.trim() ?? '');
      return { past, hides: el.scrollWidth - el.clientWidth > 1, fades: mask !== 'none' };
    });
}

/** Every size is measured and captured, each failure said with its size. */
const softly = expect.configure({ soft: true });

/** The strip fades exactly when it hides categories, measured until it holds. */
async function fadeTellsWhatHides(page: Page, where: string): Promise<void> {
  await softly
    .poll(async () => {
      const now = await strip(page);
      return now.fades === now.hides;
    }, { message: `${where}: the fade tells whether categories are hidden` })
    .toBe(true);
}

for (const language of LANGUAGES) {
  test(`SALE-F01 (hub#2409), ${language}: every category reads whole, and the hidden end fades from the first paint`, async ({
    browser,
  }) => {
    for (const size of SIZES) {
      const page = await tillAt(browser, language, size);
      const where = `${language} at ${size.width}×${size.height}`;
      await softly.poll(() => cutInStrip(page), { message: `${where}: names cut` }).toEqual([]);
      await softly.poll(async () => (await strip(page)).past, { message: `${where}: names past their box` }).toEqual([]);
      await fadeTellsWhatHides(page, where);
      // Five categories never fit beside the check: the fade is not only right when nothing is hidden.
      if (size.width === 1280) expect((await strip(page)).hides, where).toBe(true);
      await capture(page, `HUB-2409-${language}-${size.width}`);
      // Slid to its end, the last categories read whole and the fade moves to the start.
      await shown(page)
        .locator('.pos-cats')
        .evaluate((el) => el.scrollTo({ left: el.scrollWidth, behavior: 'instant' }));
      await fadeTellsWhatHides(page, `${where}, slid to its end`);
      await capture(page, `HUB-2409-${language}-${size.width}-end`);
      await page.context().close();
    }
  });
}
