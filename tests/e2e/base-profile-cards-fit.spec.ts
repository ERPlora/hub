// flow: BASE-F64 (hub#4169) — «My profile» keeps its cards inside the phone at every interface size the same screen
// offers. The size zooms the whole page, so at 120 % a 375 px phone leaves about 312 px and the commonest Android, 360 px,
// 300 px (327 px at 110 %): a column that asks for more than what is left ran past the right edge, without its margin or
// its border, and the page moved sideways.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { signedIn } from './flow-helpers';
import { horizontalOverflow, shown } from './page-on-view';
import { LARGEST_INTERFACE, rememberInterfaceSize } from './screen';
import { A } from './stack';
import { settled } from './still';

const PHONES = [
  { width: 375, height: 667 },
  { width: 360, height: 640 },
] as const;
const SCALES = [100, 110, LARGEST_INTERFACE] as const;

/** The cards whose right edge runs past the grid that holds them, with how far: none when every column fits. Both edges
 *  are read in the same coordinates, so the interface's zoom does not change the answer. */
function cardsPastTheGrid(page: Page): Promise<string[]> {
  return shown(page)
    .locator('.profile__grid')
    .evaluate((grid) => {
      const edge = grid.getBoundingClientRect().right;
      return [...grid.querySelectorAll(':scope > .profile__card')].flatMap((card) => {
        const past = card.getBoundingClientRect().right - edge;
        const title = card.querySelector('.profile__card-title')?.textContent?.trim() ?? '?';
        return past > 0.5 ? [`«${title}» ${past.toFixed(1)} px past the grid`] : [];
      });
    });
}

test('BASE-F64: on a phone, the cards of «My profile» fit its width at 100 %, 110 % and 120 %', async ({ browser }) => {
  const { context, page } = await signedIn(browser, '/profile', PHONES[0]);
  try {
    for (const scale of SCALES) {
      await rememberInterfaceSize(page, scale);
      await page.goto(`${A}/profile`);
      await expect(shown(page).locator('.profile__card').first()).toBeVisible();
      for (const size of PHONES) {
        const where = `${scale} % at ${size.width}x${size.height}`;
        await page.setViewportSize(size);
        await settled(page);
        expect.soft(await cardsPastTheGrid(page), where).toEqual([]);
        await expect.poll(() => horizontalOverflow(page), { message: `no sideways scroll at ${where}` }).toBe(0);
        await capture(page, `APP-BASE-BASE-F64-profile-cards-${scale}-${size.width}x${size.height}`);
      }
    }
  } finally {
    await context.close();
  }
});
