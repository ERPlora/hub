// Price Lists, PRICING-F16 from a list's detail: deleting it there goes back to Price Lists and never says that the list
// does not exist, whichever arrives first, the answer to the deletion or the live notice that the list is gone. The
// screen is watched from inside the page, so a notice painted only for the length of the way back still counts.
import { expect, type Page, test } from '@playwright/test';

import { login } from './login';
import { shown } from './page-on-view';
import { cleanPricing, dialog, newList, stamp } from './pricing-helpers';
import { psql } from './psql';
import { A } from './stack';

test.beforeAll(cleanPricing);
test.afterAll(cleanPricing);

const NOT_FOUND = '[data-testid=pricing-detail-not-found], [data-testid=pricing-items-retry]';

/** From now on, whether the page paints that the list does not exist (or that its prices failed), even for a moment. */
async function watchForGone(page: Page): Promise<() => Promise<boolean>> {
  await page.evaluate((selector) => {
    const flag = window as unknown as { saidGone?: boolean };
    flag.saidGone = false;
    const look = () => {
      if (document.querySelector(selector)) flag.saidGone = true;
    };
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true });
  }, NOT_FOUND);
  return () => page.evaluate(() => (window as unknown as { saidGone?: boolean }).saidGone === true);
}

async function openList(page: Page, id: string): Promise<void> {
  await page.goto(`${A}/pricing/lists/${id}`);
  await expect(shown(page).locator('[data-testid=pricing-detail-summary]')).toBeVisible();
}

async function confirmDelete(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pricing-detail-delete]').click();
  await expect(dialog(page, 'pricing-list-delete')).toBeVisible();
  await page.locator('[data-testid=pricing-list-delete-submit]').click();
}

for (const width of [375, 820, 1440]) {
  test(`At ${width}, PRICING-F16: deleted from its detail, back to Price Lists without «This price list does not exist»`, async ({ page }) => {
    // flow: PRICING-F16
    await page.setViewportSize({ width, height: width === 375 ? 667 : width === 820 ? 1180 : 900 });
    const s = stamp();
    await login(page, A, '/pricing/lists');
    const list = await newList(page, s, `DEL${width}`);
    await openList(page, list.id);
    const saidGone = await watchForGone(page);
    if (width === 375) {
      // On a phone the bar's actions go to its «⋮».
      await shown(page).locator('[data-testid=topbar-more]').click();
      await page.locator('[data-testid=topbar-more-menu] [data-testid=pricing-detail-delete]').click();
      await expect(dialog(page, 'pricing-list-delete')).toBeVisible();
      await page.locator('[data-testid=pricing-list-delete-submit]').click();
    } else {
      await confirmDelete(page);
    }
    await expect(page).toHaveURL(`${A}/pricing/lists`);
    await expect(shown(page).locator('[data-testid=pricing-lists-row]', { hasText: list.code })).toHaveCount(0);
    // The way back and the live notice are both over well within this.
    await page.waitForTimeout(1500);
    expect(await saidGone()).toBe(false);
    expect(psql(`select count(*) from pricing_pricelist where id = '${list.id}'`)).toBe('0');
  });
}

test('PRICING-F16: the live notice that the list is gone arrives before the answer, and it still goes back without saying so', async ({ page }) => {
  // flow: PRICING-F16
  const s = stamp();
  await login(page, A, '/pricing/lists');
  const list = await newList(page, s, 'DELFIRST');
  await openList(page, list.id);
  // The answer waits until the list itself is gone from the database and the stream has had time to say so, as on a
  // slow connection.
  await page.route('**/api/pricing/price_lists/delete', async (route) => {
    const response = await route.fetch();
    await page.waitForTimeout(1500);
    await route.fulfill({ response });
  });
  const saidGone = await watchForGone(page);
  await confirmDelete(page);
  await expect(page).toHaveURL(`${A}/pricing/lists`);
  await page.waitForTimeout(1500);
  expect(await saidGone()).toBe(false);
});
