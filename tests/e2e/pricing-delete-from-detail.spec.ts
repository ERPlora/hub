// Price Lists, PRICING-F16 from a list's detail: deleting it there goes back to Price Lists and never says that the list
// does not exist, whichever arrives first, the answer to the deletion or the live notice that the list is gone. The
// screen is watched from inside the page, so a notice painted only for the length of the way back still counts.
import { expect, type Page, test } from '@playwright/test';

import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanPricing, deleteFromDetail, newList, stamp } from './pricing-helpers';
import { psql } from './psql';
import { holdAnswer, saidMeanwhile } from './removal-race';
import { A } from './stack';

test.beforeAll(cleanPricing);
test.afterAll(cleanPricing);

const NOT_FOUND = '[data-testid=pricing-detail-not-found], [data-testid=pricing-items-retry]';

async function openList(page: Page, id: string): Promise<void> {
  await page.goto(`${A}/pricing/lists/${id}`);
  await expect(shown(page).locator('[data-testid=pricing-detail-summary]')).toBeVisible();
}

for (const size of FLEET_SIZES) {
  for (const held of [false, true]) {
    const when = held ? 'with the live notice before the answer' : 'as usual';
    test(`At ${size.width}, PRICING-F16 ${when}: deleted from its detail, back to Price Lists without «This price list does not exist»`, async ({ page }) => {
      // flow: PRICING-F16
      await page.setViewportSize(size);
      const s = stamp();
      await login(page, A, '/pricing/lists');
      const list = await newList(page, s, `DEL${size.width}${held ? 'H' : ''}`);
      await openList(page, list.id);
      if (held) await holdAnswer(page, '**/api/pricing/price_lists/delete');
      const said = await saidMeanwhile(page, { selector: NOT_FOUND });
      await deleteFromDetail(page);
      await expect(page).toHaveURL(`${A}/pricing/lists`);
      await expect(shown(page).locator('[data-testid=pricing-lists-row]', { hasText: list.code })).toHaveCount(0);
      // The way back and the live notice are both over well within this.
      await page.waitForTimeout(1500);
      expect(await said()).toBe(false);
      expect(psql(`select count(*) from pricing_pricelist where id = '${list.id}'`)).toBe('0');
    });
  }
}
