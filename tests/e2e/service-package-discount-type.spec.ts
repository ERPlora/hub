// The discount of a voucher in Chrome (hub#4830): «10 %» typed as a fixed amount, which its field refuses, and then the
// type changed to «Percentage». Only the discount of the chosen type counts, so «Create package» and «Save changes»
// save. The window is captured at the review sizes.
// flow: SERVICE-F12 SERVICE-F13
import { expect, type Locator, type Page, test } from '@playwright/test';

import { shown } from './page-on-view';
import { choose } from './pricing-helpers';
import { psql } from './psql';
import { capturedAtSizes, cleanUp, named, ownerPage, pick, post, REVIEW_SIZES, rowAction, settled } from './service-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

/** «10 %» left in the fixed amount, its field saying why it is none, and «Percentage» chosen with `percent` in it. */
async function percentAfterAnUnreadableAmount(page: Page, form: Locator, percent: string): Promise<void> {
  await choose(page, form.locator('[data-testid=service-package-form-discount_type]'), 'Fixed amount');
  const amount = form.locator('[data-testid=service-package-form-discount_amount]');
  await amount.locator('input').fill('10 %');
  await amount.locator('input').blur();
  await expect(amount).toContainText('This is not an amount.');
  await choose(page, form.locator('[data-testid=service-package-form-discount_type]'), 'Percentage');
  await form.locator('[data-testid=service-package-form-discount_percent] input').fill(percent);
}

test('SERVICE-F12, F13: a voucher is saved with its percentage although «10 %» was left in the fixed amount', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/service/packages');
  try {
    const cut = await post<{ id: string; name: string }>(context, '/service/services', { name: named('Cut'), price: 2000, tax_category_key: 'service.generic' });
    const name = named('Bono');
    const saved = () => psql(`select discount_type, discount_percent_bp, discount_amount from service_package where name = '${name}'`);
    await shown(page).locator('[data-testid=service-packages-add]').click();
    const form = page.locator('ion-modal[data-testid=service-package-form]');
    await form.locator('[data-testid=service-package-form-name] input').fill(name);
    await percentAfterAnUnreadableAmount(page, form, '10');
    await pick(page, 'service-package-form-line-service-0', cut.name.split(' ').pop()!, cut.name);
    const submit = form.locator('[data-testid=service-package-form-submit]');
    await capturedAtSizes(page, 'service-package-percentage', REVIEW_SIZES, async () => {
      await settled(page);
      await expect(submit).toBeInViewport();
    });
    await submit.click();
    await expect(form).toBeHidden();
    expect(saved()).toBe('percentage|1000|0');

    const id = psql(`select id from service_package where name = '${name}'`);
    await rowAction(page, 'service-packages', id, 'edit');
    await percentAfterAnUnreadableAmount(page, form, '15');
    await submit.click();
    await expect(form).toBeHidden();
    expect(saved()).toBe('percentage|1500|0');
  } finally {
    await context.close();
  }
});
