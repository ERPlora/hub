// The «Prices» of a price list opened with their order in the address (PRICING-F06): on a reload and from its link, the
// arrow is drawn on the column the rows are sorted by and points its way, in the three sizes.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { cleanPricing, CODE, createProduct, newList, post, ready, stamp, TAG } from './pricing-helpers';
import { A } from './stack';

test.beforeAll(cleanPricing);
test.afterAll(cleanPricing);

/** The arrows by the start of their drawing: `ion-icon` may carry one icon and paint another. */
const DRAWINGS = { 'm112 184': 'down', 'm112 328': 'up', 'M464 208': 'both ways' };

/** The arrow painted in the header of `column`. */
async function arrow(page: Page, column: string): Promise<string | undefined> {
  const drawing = await shown(page).locator(`thead th[data-column=${column}] ion-icon svg path`).getAttribute('d');
  return Object.entries(DRAWINGS).find(([start]) => drawing?.startsWith(start))?.[1];
}

test('PRICING-F06: the prices opened with their order in the address draw the arrow on the sorted column', async ({ page, context }) => {
  await login(page, A, '/pricing/lists');
  const s = stamp();
  const list = await newList(page, s, 'Arrow');
  for (const [n, price] of [900, 1500].entries()) {
    const product = await createProduct(context, `${TAG} Arrow ${n} ${s}`, `${CODE}-${s}-${n}`, price);
    await post(context, '/pricing/price_items', { price_list_id: list.id, product_id: product.id, price });
  }
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    for (const [order, way] of [['sort=price&dir=desc', 'down'], ['sort=price', 'up']]) {
      await page.goto(`${A}/pricing/lists/${list.id}?${order}`);
      await page.reload();
      await ready(page, 'pricing-items');
      await expect.poll(() => arrow(page, 'price')).toBe(way);
      await expect.poll(() => arrow(page, 'name')).toBe('both ways');
    }
    await page.goto(`${A}/pricing/lists/${list.id}?sort=price&dir=desc`);
    await ready(page, 'pricing-items');
    await capture(page, `PRICING-SORT-ARROW-${size.width}`);
  }
});
