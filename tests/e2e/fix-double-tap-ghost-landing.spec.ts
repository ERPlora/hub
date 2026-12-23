// flow: SALE-F03 SALE-F01
// A tablet often repeats a tap: the second tap of a double tap comes about 0.15 s after the first, on the same spot.
// When the first tap changes what is under the finger, the second landed on whatever the screen put there. On the
// Charge sheet, the «Add this payment» that covers the check shrinks the sheet, and the second tap fell on the
// backdrop, which asks «Discard changes?»; in «Payments taken», ✕ removes a payment, the next one moves up into its
// place, and the second tap removed that one too. Here, by touch on the QA's tablet held sideways and at each size,
// each is tapped twice 0.15 s apart, and only the first tap acts. A double tap on a product of the till still adds it
// twice: the finger lands on the same tile both times.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap, touchTwice } from './click-landing';
import { cleanInventory, type Product } from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { chargeSheet, drinkAndCard } from './sale-checkout-helpers';
import { cleanSales, linesOf, openTillCart, stamp, tillReady } from './sale-helpers';
import { A } from './stack';
import { settled } from './still';
import { noQuestion } from './unsaved-back-helpers';

const KEY = 'FIX-HUB-3733-GHOST-TAP';
const RUN = stamp();
/** The QA's Lenovo held sideways, as the app's window. */
const LENOVO_SIDEWAYS = { width: 1280, height: 761 };
/** The same tablet upright: there the «Add this payment» of a payment that leaves some of the check stays under the finger. */
const LENOVO_UPRIGHT = { width: 800, height: 1236 };

let product: Product;
/** The id of the business's card method. */
let card: string;

test.beforeAll(async ({ browser }) => {
  ({ product, card } = await drinkAndCard(browser, { name: `E2E Ghost ${RUN}`, sku: `E2E-GHOST-${RUN}`, price: 3000 }));
});

test.afterAll(() => {
  cleanSales();
  cleanInventory();
});

/** Two touches on the middle of `target`, 0.15 s apart, as a tablet repeats a tap. */
async function doubleTouch(page: Page, target: Locator): Promise<void> {
  await touchTwice(page, target);
  await settled(page);
}

/** The till with the run's product on a new check, and its «Charge» sheet split by card, as presented by Ionic. */
async function splitByCard(page: Page): Promise<Locator> {
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await shown(page).locator(`[data-testid=pos-product-${product.id}]`).click();
  await openTillCart(page);
  const sheet = await chargeSheet(page);
  await sheet.locator('[data-testid=sale-checkout-split]').click();
  await sheet.locator(`[data-testid=sale-checkout-method-${card}]`).click();
  return sheet;
}

/** `euros` by card typed on the keypad and added as a payment taken. */
async function takeByCard(sheet: Locator, euros: number): Promise<void> {
  await sheet.locator(`[data-testid=sale-checkout-keypad-${euros}]`).click();
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
}

const legs = (sheet: Locator): Locator => sheet.locator('[data-testid=sale-checkout-leg]');

for (const size of [LENOVO_SIDEWAYS, LENOVO_UPRIGHT, ...FLEET_SIZES]) {
  const at = `${size.width}x${size.height}`;

  test.describe(at, () => {
    test.use({ hasTouch: true, viewport: size });

    test(`SALE-F03: a double tap on the «Add this payment» that covers the check takes it once and asks nothing (${at})`, async ({ page }) => {
      const sheet = await splitByCard(page);
      await takeByCard(sheet, 2);
      await expect(legs(sheet)).toHaveCount(1);
      await afterADoubleTap(page);

      await doubleTouch(page, sheet.locator('[data-testid=sale-checkout-add-leg]'));
      await capture(page, `${KEY}-covered-${at}`);

      await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toHaveAttribute('data-covered', 'true');
      await noQuestion(page);
      await expect(sheet).toBeVisible();
      await expect(legs(sheet)).toHaveCount(2);
    });

    test(`SALE-F03: a double tap on the «Add this payment» that leaves some of the check takes one payment (${at})`, async ({ page }) => {
      const sheet = await splitByCard(page);
      await sheet.locator('[data-testid=sale-checkout-keypad-2]').click();

      await doubleTouch(page, sheet.locator('[data-testid=sale-checkout-add-leg]'));
      await capture(page, `${KEY}-partial-${at}`);

      await expect(legs(sheet)).toHaveCount(1);
      await expect(legs(sheet).first()).toContainText('2.00');
      await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toContainText('28.00');
    });

    // On an upright tablet the sheet shrinks from its middle (820) or from its top (800): the next payment's ✕ ends away from
    // the finger, and the repeat misses it with or without the guard, so there this test would prove nothing.
    if (size.width !== 820 && size.width !== 800) test(`SALE-F03: a double tap on ✕ of a payment taken removes that one, not the one that moves up into its place (${at})`, async ({ page }) => {
      const sheet = await splitByCard(page);
      for (const euros of [1, 2, 3]) await takeByCard(sheet, euros);
      await expect(legs(sheet)).toHaveCount(3);

      await doubleTouch(page, legs(sheet).first().locator('[data-testid=sale-checkout-leg-remove]'));
      await capture(page, `${KEY}-removed-${at}`);

      await expect(legs(sheet)).toHaveCount(2);
      await expect(legs(sheet).first()).toContainText('2.00');
      await expect(legs(sheet).last()).toContainText('3.00');
    });

    test(`SALE-F01: a double tap on a product of the till still adds it twice (${at})`, async ({ page }) => {
      await login(page, A, '/sale/pos');
      await tillReady(page);
      await doubleTouch(page, shown(page).locator(`[data-testid=pos-product-${product.id}]`));
      await openTillCart(page);
      await capture(page, `${KEY}-two-on-the-check-${at}`);
      await saveSessionForTheSweep(page.context());

      await expect(linesOf(page, product).first().locator('[data-testid=pos-qty-field]')).toHaveValue('2');
    });
  });
}
