// flow: SALE-F01
// hub#3993: with a screen reader, the till's cart button says how many items and the total of now, and Back and the menu
// button say their names in the Hub's language as soon as the app opens again on the till, not on Home. Ionic hands a
// button's `aria-*` to the button it draws inside only once, as it loads; the names are read as a screen reader hears
// them, by role and name. What a run creates, its product and its check, is deleted after it.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { type Product } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanTill, dishForTheTill, stamp, tillIsPhone, tillReady } from './sale-helpers';

const KEY = 'FIX-HUB-3993-CART-FAB-NAME';
const RUN = stamp();
/** dishForTheTill prices the dish at 7,00 €: two of them. */
const TWO_DISHES = '14,00';

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'FABNAME', RUN);
});

test.afterAll(cleanTill);

/** The names of the bar a screen reader hears: Back always, the menu button where the side menu is not pinned. */
async function expectBarInSpanish(page: Page): Promise<void> {
  const bar = shown(page).locator('ion-header');
  await expect(bar.getByRole('button', { name: 'Atrás', exact: true })).toBeVisible();
  await expect(bar.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
  await expect(bar.getByRole('button', { name: 'Open menu', exact: true })).toHaveCount(0);
  if (await bar.locator('ion-menu-button').isVisible()) {
    await expect(bar.getByRole('button', { name: 'Abrir menú', exact: true })).toBeVisible();
  }
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`SALE-F01 ${label}: the app opened again on the till says Back and the menu in Spanish, and the cart button its count and total`, async ({
    browser,
  }) => {
    const { context, page } = await signedInSpanish(browser, size, '/sale/pos');
    await saveSessionForTheSweep(context);
    await tillReady(page);
    await expectBarInSpanish(page);

    // The app opens again where it was, on the till: a fresh load, with nothing of the shell already on the page.
    await page.reload();
    await tillReady(page);
    await expectBarInSpanish(page);

    if (await tillIsPhone(page)) {
      const till = shown(page).locator('[data-testid=pos-till]');
      await expect(till.getByRole('button', { name: 'Abrir carrito', exact: true })).toBeVisible();
      const tile = shown(page).locator(`[data-testid=pos-product-${dish.id}]`);
      await tile.click();
      await expect(till.locator('[data-testid=pos-cart-fab-count]')).toHaveText('1');
      await tile.click();
      await expect(till.locator('[data-testid=pos-cart-fab-count]')).toHaveText('2');
      // The count moves before the total the server works out: the name is read once the button shows the two dishes.
      await expect(till.locator('[data-testid=pos-cart-fab-total]')).toHaveText(new RegExp(`^${TWO_DISHES}\\s€$`));
      await expect(
        till.getByRole('button', { name: new RegExp(`^Abrir carrito, 2 artículos, total ${TWO_DISHES}\\s€$`) }),
      ).toBeVisible();
    }
    await capture(page, `${KEY}-${label}`);
    await context.close();
  });
}
