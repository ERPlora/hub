// flow: INVENTORY-F01, SERVICE-F01, STAFF-F02, PRICING-F10 — a window of a form that stops «Save» before sending, with a field it marks itself
// (a negative price), and the person down at its end: the press brings the marked field into view with its reason, as
// it does with what the server refuses; before, the window stayed still and the reason sat above, out of view.
// «New product» and «New service», at 1440×900, 820×1180 and 375×667. Nothing is saved. And the other way round: a field
// further down refused by the server with the person up at the start of the window (a commission of 150 %, and the last
// field of «New rule», an end before its start), whose reason is read whole above the window's buttons.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { localDay, pickDay } from './date-time-fields';
import { fill, pickCombo, presentedDialog, productsReady } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { openDiscounts } from './pricing-helpers';
import { ownerPage, pick, post, rowAction } from './service-helpers';
import { A } from './stack';
import { staffCleanUp } from './staff-helpers';
import { expectUncovered } from './uncovered';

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
    await expectUncovered(price.locator('.error-text'), `at ${size.width}: its reason is read whole`);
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

const NAMED = 'E2E Reason';
test.afterAll(() => staffCleanUp(NAMED));

/** «Save» pressed with the person at the start of the window: the reason of the refused `field` is read whole. */
async function savedFromTheStart(form: Locator, field: Locator, words: RegExp, message: string): Promise<void> {
  await form.locator('.ep-form-modal__body').evaluate((body) => body.scrollTo({ top: 0 }));
  await form.locator('.ep-form-modal__submit').click();
  const reason = field.locator('.error-text');
  await expect(reason).toHaveText(words);
  await expectUncovered(reason, message);
}

for (const size of [...FLEET_SIZES, { width: 375, height: 812 }]) {
  const at = `${size.width}x${size.height}`;
  test(`STAFF-F02: a refused commission says why above the buttons, from the start of the window, at ${at}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/staff/members', size);
    const last = `Ruiz ${Date.now().toString(36)}`;
    const person = await post<{ id: string }>(context, '/staff/members', { first_name: NAMED, last_name: last });
    await shown(page).locator('[data-testid=staff-members-search] input').fill(last);
    const form = await presentedDialog(page, 'staff-member-form', () => rowAction(page, 'staff-members', person.id, 'edit'));
    await fill(form, 'staff-member-form-commission_rate', '150');
    const commission = form.locator('[data-testid=staff-member-form-commission_rate]');
    await savedFromTheStart(form, commission, /100/, `at ${at}: why the commission was refused`);
    await capture(page, `APP-STAFF-F02-refused-reason-${at}`);
    await context.close();
  });

  test(`PRICING-F10: the last field of a window, refused, says why above the buttons at ${at}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/pricing/lists', size);
    await openDiscounts(page);
    const form = await presentedDialog(page, 'pricing-rule-form', () => shown(page).locator('[data-testid=pricing-rules-add]').click());
    await fill(form, 'pricing-rule-form-code', 'E2E-REASON');
    await fill(form, 'pricing-rule-form-name', NAMED);
    await fill(form, 'pricing-rule-form-percent', '10');
    await pickDay(page, form.locator('[data-testid=pricing-rule-form-valid_from]'), localDay(2));
    const until = form.locator('[data-testid=pricing-rule-form-valid_until]');
    await pickDay(page, until, localDay(1));
    await savedFromTheStart(form, until, /\w/, `at ${at}: why the last day was refused`);
    await capture(page, `APP-PRICING-F10-refused-reason-${at}`);
    await context.close();
  });
}
