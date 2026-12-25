// flow: SALE-F17
// hub#4517: on a desk, «Open checks» closes with Escape although the focus stays on the bar's button, and a tap
// anywhere outside it closes it and does nothing else: on the catalog it used to fall on the product, which went into
// the check hidden under the dropdown. Gone to another screen and back, it is closed. On a tablet, where the check is a
// drawer, Escape closes the dropdown and leaves the drawer open. What a run creates (its product and its check) is
// deleted after it.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { createProduct, type Product } from './inventory-helpers';
import { shown } from './page-on-view';
import { addToTill, cleanTill, openTillCart, stamp } from './sale-helpers';
import { ownerPage } from './service-helpers';

const RUN = stamp();
const DESK = { width: 1440, height: 900 };

let product: Product;

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerPage(browser, '/sale/pos', DESK);
  product = await createProduct(context, { name: `E2E Open checks ${RUN}`, sku: `E2E-OPENCHK-${RUN}`, price: 450 });
  await context.close();
});

test.afterAll(cleanTill);

const dropdown = (page: Page) => shown(page).locator('[data-testid=pos-checks]');
const lines = (page: Page) => shown(page).locator('[data-testid=pos-cart] [data-testid^=pos-line-]').filter({ hasText: product.name });

async function open(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-open-checks]').click();
  await expect(dropdown(page)).toBeVisible();
}

test('SALE-F17: «Open checks» closes with Escape, with a tap on the catalog that adds nothing, and on leaving the till', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos', DESK);
  try {
    await addToTill(page, product);
    await expect(lines(page)).toHaveCount(1);

    await open(page);
    await capture(page, 'sale-open-checks-open-1440x900');
    await page.keyboard.press('Escape');
    await expect(dropdown(page)).toBeHidden();

    await open(page);
    // Where the person taps, whatever is on top: Playwright would wait for the tile to be uncovered.
    const tile = (await shown(page).locator(`[data-testid=pos-product-${product.id}]`).boundingBox())!;
    await page.mouse.click(tile.x + tile.width / 2, tile.y + tile.height / 2);
    await expect(dropdown(page)).toBeHidden();
    await expect(lines(page), 'the tap that closed it added nothing').toHaveCount(1);
    await expect(shown(page).locator('[data-testid=pos-cart] [data-testid^=pos-qty-]').first()).toBeVisible();

    // Away to Home and back by its «Sales & POS», and by the browser's back.
    for (const back of [() => shown(page).locator('a[href="/sale/pos"]').first().click(), () => page.goBack()]) {
      await open(page);
      await page.locator('[data-testid=nav-home]').click();
      await expect(page).toHaveURL(/:\d+\/$/);
      await back();
      await expect(shown(page).locator('[data-testid=pos-till]')).toBeVisible();
      await expect(dropdown(page)).toBeHidden();
    }
  } finally {
    await context.close();
  }
});

test('SALE-F17: on a tablet, Escape closes «Open checks» and the check’s drawer stays open', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos', { width: 820, height: 1180 });
  try {
    await addToTill(page, product);
    await openTillCart(page);
    await open(page);
    await page.keyboard.press('Escape');
    await expect(dropdown(page)).toBeHidden();
    await expect(shown(page).locator('[data-testid=pos-till]')).toHaveClass(/pos-till--cart-open/);
    await capture(page, 'sale-open-checks-escape-820x1180');
  } finally {
    await context.close();
  }
});
