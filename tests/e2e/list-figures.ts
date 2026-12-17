// The strip of figures over a list (the library's StatStrip), as the specs of the lists that carry one drive it: a
// figure by its key, its amount, whether every amount lies whole inside its card, and a figure pressed to filter the list.
import { expect, type Locator, type Page } from '@playwright/test';

import { shown } from './page-on-view';

/** The strip whose test id is `strip`, over the list whose rows are `row`, with the figures `keys`. */
export function listStrip(strip: string, row: string, keys: readonly string[]) {
  const figure = (page: Page, key: string): Locator => shown(page).locator(`[data-testid=${strip}-${key}]`);
  const value = (page: Page, key: string): Locator => figure(page, key).locator('.ep-stat-card__value');
  return {
    figure,
    value,
    /** Every figure's text lies whole inside its card, measured on its letters once the page has settled in its size. */
    async fits(page: Page): Promise<void> {
      for (const key of keys) {
        const inside = () =>
          value(page, key).evaluate((element) => {
            const text = document.createRange();
            text.selectNodeContents(element);
            const letters = text.getBoundingClientRect();
            const card = element.closest('.ep-stat-card')!.getBoundingClientRect();
            return letters.left >= card.left && letters.right <= card.right;
          });
        await expect.poll(inside, { message: `${key} at ${page.viewportSize()?.width} px` }).toBe(true);
      }
    },
    /** Presses the figure `key`: it comes picked, the list keeps `count` rows and the address its `status`. */
    async pick(page: Page, key: string, shows: { count: number; status: string }): Promise<void> {
      await figure(page, key).click();
      await expect(figure(page, key)).toHaveAttribute('aria-pressed', 'true');
      await expect(shown(page).locator(row)).toHaveCount(shows.count);
      await expect(page).toHaveURL(new RegExp(`[?&]status=${shows.status}`));
    },
  };
}
