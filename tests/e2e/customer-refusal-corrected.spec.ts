// Customers in Chrome (apps/customer/WORKBOOK.md): a refused field loses its reason as soon as the person corrects it,
// before pressing the button again, and the reason comes back if the next try is refused too (hub#3322):
//   - CUSTOMER-F29: «New custom field» of type Select without options, then with them; a name another field has,
//     then another name;
//   - CUSTOMER-F01: «Add» with a phone that is not one of its country, then a right one.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { cleanUp, customersReady, e2eName, inputOf } from './customer-helpers';
import { pickSelect } from './tax-helpers';

test.afterAll(() => cleanUp());

/** The three sizes the fleet checks and the tablet the hub is used on, in landscape. */
const SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '1180x820', width: 1180, height: 820 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
];

/** Customers › Fields with «New custom field» open. */
async function newField(page: Page): Promise<Locator> {
  await shown(page).locator('[data-testid=customer-fields-add]').click();
  const form = page.locator('ion-modal[data-testid=customer-field-form]');
  await expect(form).toBeVisible();
  return form;
}

test('CUSTOMER-F29: a select without options, and a name another field has, lose their reason once corrected (hub#3322)', async ({ page, context }) => {
  await login(page, A, '/customer/fields');
  const field = (form: Locator, testid: string) => form.locator(`[data-testid=${testid}]`);
  const save = (form: Locator) => form.locator('[data-testid=customer-field-form-submit]').click();

  // Select without options: refused under «Options»; writing them takes it away, and the field is created.
  const name = e2eName('F29 Dye');
  const select = await newField(page);
  await inputOf(select, 'customer-field-form-name').fill(name);
  await pickSelect(page, field(select, 'customer-field-form-type'), /^(Select|Selección)$/);
  await save(select);
  await expect(field(select, 'customer-field-form-options')).toHaveClass(/ion-invalid/);
  await expect(field(select, 'customer-field-form-options').locator('.error-text')).not.toBeEmpty();
  await capturedAtSizes(page, 'customer-field-options-refused', SIZES, () => expect(select).toBeVisible());
  await inputOf(select, 'customer-field-form-options').fill('Blonde, Brown');
  await expect(field(select, 'customer-field-form-options')).not.toHaveClass(/ion-invalid/);
  await capturedAtSizes(page, 'customer-field-options-corrected', SIZES, () => expect(select).toBeVisible());
  await save(select);
  await expect(select).toBeHidden();

  // The same name again: refused under «Name»; another name takes it away; the same one again brings it back.
  const twin = await newField(page);
  await inputOf(twin, 'customer-field-form-name').fill(name);
  await save(twin);
  await expect(field(twin, 'customer-field-form-name')).toHaveClass(/ion-invalid/);
  await inputOf(twin, 'customer-field-form-name').fill(`${name} 2`);
  await expect(field(twin, 'customer-field-form-name')).not.toHaveClass(/ion-invalid/);
  await inputOf(twin, 'customer-field-form-name').fill(name);
  await save(twin);
  await expect(field(twin, 'customer-field-form-name')).toHaveClass(/ion-invalid/);
  await inputOf(twin, 'customer-field-form-name').fill(`${name} 2`);
  await save(twin);
  await expect(twin).toBeHidden();
  const fields = await api<{ rows: { name: string }[] }>(context, A, 'GET', `/customer/fields?search=${encodeURIComponent(name)}`);
  expect(fields.status).toBe(200);
  expect(fields.data.rows.map((row) => row.name).sort()).toEqual([name, `${name} 2`]);
});

test('CUSTOMER-F01: a phone that is not one of its country loses its reason once another is typed (hub#3322)', async ({ page }) => {
  await login(page, A, '/customer/customers');
  await customersReady(page);
  await shown(page).locator('[data-testid=customer-list-add]').click();
  const dialog = page.locator('ion-modal[data-testid=customer-create]');
  await inputOf(dialog, 'customer-form-name').fill(e2eName('F01 Eva'));
  await inputOf(dialog, 'customer-form-phone').fill('600111');
  await dialog.locator('[data-testid=customer-create-submit]').click();
  const phone = dialog.locator('[data-testid=customer-form-phone]');
  await expect(phone).toHaveClass(/ion-invalid/);
  await inputOf(dialog, 'customer-form-phone').fill('+34 600 111 222');
  await expect(phone).not.toHaveClass(/ion-invalid/);
  await dialog.locator('[data-testid=customer-create-submit]').click();
  await expect(dialog).toBeHidden();
});
