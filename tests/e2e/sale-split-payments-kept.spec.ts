// flow: SALE-F03
// hub#3519: with payments taken in a split, a tap outside the Charge sheet asks «Discard changes?» before throwing them
// away, at every size. On the QA's tablet it was the second tap of a double tap on the last «Add this payment»: once
// covered, the sheet keeps only the payments taken and shrinks, the tap fell outside and the sheet closed with the check
// unpaid and nothing said. «Keep editing» leaves the sheet with its payments; «Discard changes» closes it with nothing
// charged. What a run creates, its product `E2E-SPLITKEEP-<run>` and its check, is deleted after it.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { cleanSales, newestSaleOf, openTillCart, stamp, tillReady } from './sale-helpers';
import { A } from './stack';

const KEY = 'FIX-HUB-3519-SPLIT-KEPT';
const RUN = stamp();
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;
const QUESTION = /^(Discard changes\?|¿Descartar los cambios\?)$/;
const NOT_SAVED = /^(The payments taken are not saved and the check stays unpaid\.|Los cobros tomados no se guardan y la cuenta sigue sin cobrar\.)$/;

let product: Product;
/** The id of the business's card method. */
let card: string;

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  product = await createProduct(context, { name: `E2E Split ${RUN}`, sku: `E2E-SPLITKEEP-${RUN}`, price: 370, tax_category_key: 'restaurant.drink' });
  const methods = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  card = methods.data.rows.find((row) => row.type === 'card')!.id;
  await context.close();
});

test.afterAll(() => {
  cleanSales();
  cleanInventory();
});

/** A tap on the backdrop, in the window's top-left corner: outside the sheet at every size once it has shrunk. */
const tapOutside = (page: Page) => page.mouse.click(4, 4);

/** On the till with the run's product on the check: «Charge», «Split the payment», €2.00 by card, then the rest by
 *  card. Covered, the sheet keeps only its two payments taken. */
async function splitAndCover(page: Page): Promise<Locator> {
  await openTillCart(page);
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await sheet.locator('[data-testid=sale-checkout-split]').click();
  await sheet.locator(`[data-testid=sale-checkout-method-${card}]`).click();
  await sheet.locator('[data-testid=sale-checkout-keypad-2]').click();
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await sheet.locator('[data-testid=sale-checkout-add-leg]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toHaveCount(2);
  await expect(sheet.locator('[data-testid=sale-checkout-remaining]')).toHaveAttribute('data-covered', 'true');
  return sheet;
}

for (const size of SIZES) {
  test(`SALE-F03 at ${size.label}: a tap outside with payments taken asks first; «Keep editing» keeps them, «Discard changes» charges nothing`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await login(page, A, '/sale/pos');
    await tillReady(page);
    await shown(page).locator(`[data-testid=pos-product-${product.id}]`).click();
    const sheet = await splitAndCover(page);

    await tapOutside(page);
    const question = page.getByRole('alertdialog', { name: QUESTION });
    await expect(question).toBeVisible();
    await expect(question.locator('.ep-confirm-dialog__message')).toHaveText(NOT_SAVED);
    await capture(page, `${KEY}-question-${size.label}`);
    await question.locator('.ep-form-modal__cancel').click();
    await expect(question).toBeHidden();
    await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toHaveCount(2);

    await tapOutside(page);
    await expect(question).toBeVisible();
    await question.locator('.ep-form-modal__submit').click();
    await expect(sheet).toBeHidden();
    await openTillCart(page);
    await expect(shown(page).locator('[data-testid=pos-charge]')).toBeVisible();
    await expect(newestSaleOf(context, product.sku)).rejects.toThrow(/no recent sale/);

    // The next «Charge» starts again, and with nothing taken a tap outside closes it at once.
    await shown(page).locator('[data-testid=pos-charge]').click();
    await expect(sheet.locator('[data-testid=sale-checkout-split]')).toBeVisible();
    await expect(sheet.locator('[data-testid=sale-checkout-leg]')).toHaveCount(0);
    await tapOutside(page);
    await expect(sheet).toBeHidden();
    await expect(question).toBeHidden();
    await openTillCart(page);
    await shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: product.name }).first().waitFor({ state: 'attached' });
  });
}
