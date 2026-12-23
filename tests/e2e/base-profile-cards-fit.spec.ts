// flow: BASE-F64 — «My profile» at the largest interface sizes it offers keeps its cards inside the screen, with
// their margin, as at 100 %: on a low phone at 120 %, on the narrowest common Android at 110 % and 120 %, on a tablet
// and on a desk; the page never scrolls sideways.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { signedIn } from './flow-helpers';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { interfaceSize, THREE_SIZES } from './screen';
import { settled } from './still';

const ANDROID = { width: 360, height: 740 };

const SIZES_AT = [
  { scale: 120, sizes: [...THREE_SIZES, ANDROID] },
  { scale: 110, sizes: [ANDROID] },
];

/** How far each card of the page reaches past the right edge of the page's own content (its summary, which takes the
 *  whole width): 0 when every card fits. Both are measured in the same zoomed coordinates. */
async function cardsPastTheEdge(page: Page): Promise<number[]> {
  const edge = await shown(page).getByTestId('profile-summary').evaluate((summary) => summary.getBoundingClientRect().right);
  return shown(page)
    .locator('section.profile__card')
    .evaluateAll((cards, right) => cards.map((card) => Math.max(0, Math.round(card.getBoundingClientRect().right - right))), edge);
}

test('«My profile» at its largest interface sizes keeps every card inside the screen at every size', async ({ browser }) => {
  test.slow(); // five sizes, each settled and captured, after a login through the SaaS
  const { context, page } = await signedIn(browser, '/profile', THREE_SIZES[0]);
  try {
    await expect(shown(page).getByTestId('profile-summary')).toBeVisible({ timeout: 30_000 });
    await saveSessionForTheSweep(context);
    for (const { scale, sizes } of SIZES_AT) {
      await interfaceSize(page, scale);
      for (const size of sizes) {
        const where = `${scale} % at ${size.width}x${size.height}`;
        await page.setViewportSize(size);
        await settled(page);
        await capture(page, `APP-BASE-BASE-F64-cards-${scale}-${size.width}x${size.height}`);
        expect.soft(await cardsPastTheEdge(page), where).toEqual([0, 0, 0]);
        expect.soft(await horizontalOverflow(page), where).toBe(0);
      }
    }
  } finally {
    await context.close();
  }
});
