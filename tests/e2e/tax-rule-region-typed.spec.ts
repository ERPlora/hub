// Taxes → Rules → «+» in Chrome (TAX-F04, apps/tax/WORKBOOK.md): the Region a person types is what the rule keeps, the
// moment they press Enter or «Add». Typed at a normal pace, the field once told the form about it 300 ms after the
// last key: an Enter right after the region sent the rule without it (a rule for the whole country), and correcting a
// refused region lost letters («ES-CN» became «E-CN»). Each test makes a category of its own; `afterAll` deletes them.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { login } from './login';
import { shown } from './page-on-view';
import { A } from './stack';
import { cleanUp, freshCategory, pickCombo, pickSelect, rulesOf } from './tax-helpers';

test.afterAll(cleanUp);

const REGION_UNKNOWN = /Enter an ISO 3166-2 region, such as ES-CN\.|Escribe una región ISO 3166-2, por ejemplo ES-CN\./;

/** «New tax rule» open, with Spain, the category `key`, 7 % and IGIC chosen: all but the region. */
async function newCanaryRule(page: Page, key: string): Promise<Locator> {
  await shown(page).locator('[data-testid=tax-rules-add]').click();
  const dialog = page.locator('ion-modal[data-testid=tax-rule-form]');
  await expect(dialog).toBeVisible();
  await pickCombo(page, dialog, 'tax-rule-form-country_code', 'Spain', 'ES');
  await pickCombo(page, dialog, 'tax-rule-form-tax_category_key', key, key);
  await dialog.locator('[data-testid=tax-rule-form-rate_pct] input').fill('7');
  await pickSelect(page, dialog.locator('[data-testid=tax-rule-form-tax_type]'), /^IGIC/);
  return dialog;
}

/** The POST of the rule the next submit sends. */
const ruleSent = (page: Page) => page.waitForRequest((r) => r.method() === 'POST' && new URL(r.url()).pathname === '/api/tax/rules');

test('TAX-F04: the region typed right before Enter is the rule’s region, not the whole country', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tax/rules');
  const key = await freshCategory(context, 'region');
  const dialog = await newCanaryRule(page, key);

  const region = dialog.locator('[data-testid=tax-rule-form-region_code] input');
  await region.click();
  const sent = ruleSent(page);
  await region.pressSequentially('ES-CN');
  await region.press('Enter');

  expect((await sent).postDataJSON()).toMatchObject({ country_code: 'ES', region_code: 'ES-CN', tax_category_key: key });
  await expect(dialog).toBeHidden();
  expect((await rulesOf(context, key)).map((rule) => rule.region_code)).toEqual(['ES-CN']);
});

test('TAX-F04: a refused region corrected at a normal pace keeps every letter and «Add» saves it', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tax/rules');
  const key = await freshCategory(context, 'regionfix');
  const dialog = await newCanaryRule(page, key);
  const field = dialog.locator('[data-testid=tax-rule-form-region_code]');
  const region = field.locator('input');
  const add = dialog.locator('[data-testid=tax-rule-form-submit]');

  // «Canary» is not an ISO 3166-2 region: refused under the Region, nothing saved.
  await region.click();
  await region.pressSequentially('Canary');
  await add.click();
  await expect(field.locator('.error-text')).toHaveText(REGION_UNKNOWN);
  expect(await rulesOf(context, key)).toEqual([]);
  await capture(page, 'APP-TAX-rule-region-refused-1440');

  // About five keys a second, over the selected text: what is typed is what the field holds.
  await region.selectText();
  await region.pressSequentially('ES-CN', { delay: 180 });
  await expect(region).toHaveValue('ES-CN');
  await expect(field).not.toHaveClass(/ion-invalid/);
  await capture(page, 'APP-TAX-rule-region-corrected-1440');

  const sent = ruleSent(page);
  await add.click();
  expect((await sent).postDataJSON()).toMatchObject({ region_code: 'ES-CN' });
  await expect(dialog).toBeHidden();
  expect((await rulesOf(context, key)).map((rule) => rule.region_code)).toEqual(['ES-CN']);
});
