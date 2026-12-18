// A phone's list still grows at the end after a search that lands while the person is already there (SERVICE-F07).
// The search box waits a moment before it searches: a person who reaches the end meanwhile asks for more of the rows
// before, an ask the new search drops. Services › Categories at 390×844, with 160 categories created while it is open:
// the person searches their common beginning and goes straight to the end; the new rows left at the end of the page,
// with nothing more to scroll, bring the next ones, and the end of the scroll brings the rest (100, 150, 160).
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { scrollToEnd } from './infinite-scroll-helpers';
import { shown } from './page-on-view';
import { cleanUp, named, ownerPage, post, VIEWPORTS } from './service-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

const COUNT = 160;
/** Categories the search leaves out: «of 160» then says the search has landed. */
const OTHERS = 10;

const rows = (page: Page) => shown(page).locator('[data-testid=service-categories-row]');
/** The count the list's footer says: «Showing 1–50 of 170 categories» → 170. */
const total = async (page: Page) => Number((await shown(page).locator('.data-table__pager').innerText()).match(/of\s+([\d,]+)/)?.[1].replace(',', '') ?? 0);

/** What Ionic's infinite scroll holds when the list stops growing. */
function infiniteState(page: Page) {
  return shown(page)
    .locator('ion-infinite-scroll')
    .first()
    .evaluate((el) => {
      const ionic = el as HTMLElement & { disabled?: boolean; didFire?: boolean; isLoading?: boolean };
      return { disabled: ionic.disabled, didFire: ionic.didFire, isLoading: ionic.isLoading, pending: el.classList.contains('data-table__infinite--pending') };
    });
}

/** Scrolls to the end until the list holds `expected` rows, or 15 s pass: the rows it holds then. */
async function grownTo(page: Page, expected: number): Promise<number> {
  const until = Date.now() + 15_000;
  let count = await rows(page).count();
  while (count < expected && Date.now() < until) {
    await scrollToEnd(page);
    await page.waitForTimeout(500);
    count = await rows(page).count();
  }
  return count;
}

test('phone: a search that lands with the person already at the end of the list still grows it', async ({ browser }) => {
  test.setTimeout(240_000);
  const prefix = named('Grow');
  const { context, page } = await ownerPage(browser, '/service/categories', VIEWPORTS.phone);
  try {
    await shown(page).locator('[data-testid=service-categories-empty], [data-testid=service-categories-row]').first().waitFor({ state: 'visible' });
    const other = named('Other');
    for (let i = 1; i <= OTHERS; i += 1) await post(context, '/service/categories', { name: `${other} ${i}` });
    for (let i = 1; i <= COUNT; i += 1) {
      await post(context, '/service/categories', { name: `${prefix} ${String(i).padStart(3, '0')}` });
    }
    await expect.poll(() => total(page)).toBeGreaterThanOrEqual(COUNT + OTHERS);

    await shown(page).locator('[data-testid=service-categories-search] input').fill(prefix);
    await scrollToEnd(page);
    await expect.poll(() => total(page)).toBe(COUNT);
    // Nothing more to scroll: the rows left at the end of the page bring the next ones by themselves.
    await expect.poll(() => rows(page).count(), { timeout: 10_000 }).toBeGreaterThan(50);

    const grown = [await rows(page).count()];
    for (const expected of [150, COUNT]) grown.push(await grownTo(page, expected));
    const state = await infiniteState(page);
    await capture(page, 'fix-phone-list-grows-after-search-at-end--phone');
    expect(grown, `the list grows at the end (Ionic: ${JSON.stringify(state)})`).toEqual([100, 150, COUNT]);
  } finally {
    await context.close();
  }
});
