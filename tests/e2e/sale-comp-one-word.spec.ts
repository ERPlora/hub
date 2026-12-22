// flow: SALE-F15, SALE-F21
// In English a comp has one word at the till, «Comp»: its mark, the text under the line and the button. The bill the
// guest reads says «(On the house)», as the printed bill and the receipt do.
import { expect, test } from '@playwright/test';

import type { Product } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { checkWithDish, cleanTill, dishForTheTill, stamp } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'COMPWORD', RUN);
});

test.afterAll(cleanTill);

for (const size of THREE_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`SALE-F15, SALE-F21: a comped line is a «Comp» at the till and «(On the house)» on the bill at ${label}`, async ({ browser }) => {
    const context = await browser.newContext({ baseURL: A, locale: 'en-US', viewport: size });
    try {
      const page = await context.newPage();
      await checkWithDish(page, context, 'en', dish);
      await saveSessionForTheSweep(context);
      const line = shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: dish.name }).first();
      const gift = line.locator('[data-testid$=-gift]');
      await expect(gift).toHaveAttribute('title', 'Comp / un-comp line');
      await gift.click();
      await expect(line.locator('.pos-line__gift')).toHaveText('Comp');
      await expect(line.locator('.pos-line__meta')).toContainText('· Comp');
      await expect(shown(page).locator('[data-testid=pos-total]')).toContainText('0.00');
      await capturedFitting(page, `SALE-F15-comp-word-${label}`, label);

      await shown(page).locator('[data-testid=pos-prebill]').click();
      await expect(page.locator('[data-testid=pos-prebill-paper]')).toContainText(`${dish.name} (On the house)`);
      await capturedFitting(page, `SALE-F21-comp-word-${label}`, label);
    } finally {
      await context.close();
    }
  });
}
