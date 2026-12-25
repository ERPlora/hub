// flow: INVENTORY-F01, SERVICE-F01 — a window of a form that stops «Save» before sending, with a field it marks itself
// (a negative price), and the person down at its end: the press brings the marked field into view with its reason, as
// it does with what the server refuses; before, the window stayed still and the reason sat above, out of view.
// «New product» and «New service», at 1440×900, 820×1180 and 375×667. Nothing is saved.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { fill, pickCombo, presentedDialog, productsReady } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { pick } from './service-helpers';
import { A } from './stack';

const NEGATIVE = /(This amount cannot be negative\.|Este importe no puede ser negativo\.)/;

/** The window's fields scrolled down to their end, where the person presses «Save» after the last one. */
const downToTheEnd = (form: Locator) =>
  form.locator('.ep-form-modal__body').evaluate((body) => body.scrollTo({ top: body.scrollHeight }));

/** A window of the run: its price field, the prefix of its captures and the widths where it is taller than the screen. */
interface PricedWindow {
  form: Locator;
  price: Locator;
  key: string;
  tallerAt: readonly number[];
}

/** At each size: down to the end, «Save», and the marked price is in view with its reason. Where the window is taller
 *  than the screen, the price was out of view before the press. */
async function savedFarFromThePrice(page: Page, { form, price, key, tallerAt }: PricedWindow): Promise<void> {
  const save = form.locator('.ep-form-modal__submit');
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await downToTheEnd(form);
    if (tallerAt.includes(size.width)) {
      await expect(price, `at ${size.width}: the price is above what the window shows`).not.toBeInViewport();
    }
    await save.click();
    await expect(price).toContainText(NEGATIVE);
    await expect(price, `at ${size.width}: «Save» brings the marked price into view`).toBeInViewport({ ratio: 1 });
    await expect(form).toBeVisible();
    await capture(page, `${key}-marked-in-view-${size.width}x${size.height}`);
  }
}

test('INVENTORY-F01: «Save» with a negative price, down at the end of «New product», brings the price into view', async ({ page }) => {
  await login(page, A, '/inventory/products');
  await productsReady(page);
  const form = await presentedDialog(page, 'inventory-product-form', () =>
    shown(page).locator('[data-testid=inventory-products-add]').click(),
  );
  await fill(form, 'inventory-product-name', 'E2E Negative price');
  await fill(form, 'inventory-product-price', '-1');
  await pickCombo(page, form.locator('[data-testid=inventory-product-tax]'), 'generic', /(Product — generic|Producto — general).*21/);
  const price = form.locator('[data-testid=inventory-product-price]');
  await savedFarFromThePrice(page, { form, price, key: 'APP-INVENTORY-F01', tallerAt: [1440, 820, 375] });
});

test('SERVICE-F01: «Save» with a negative price, down at the end of «New service», brings the price into view', async ({ page }) => {
  await login(page, A, '/service/services');
  const view = shown(page);
  await view.locator('[data-testid=service-services-empty], [data-testid=service-services-row]').first().waitFor({ state: 'visible' });
  const form = await presentedDialog(page, 'service-form', () => view.locator('[data-testid=service-services-add]').click());
  await fill(form, 'service-form-name', 'E2E Negative price');
  await fill(form, 'service-form-price', '-1');
  await pick(page, 'service-form-tax', 'generic', 'Service — generic');
  // The service's window fits a desk and a tablet whole: only the phone's sheet scrolls.
  const price = form.locator('[data-testid=service-form-price]');
  await savedFarFromThePrice(page, { form, price, key: 'APP-SERVICE-F01', tallerAt: [375] });
});
