// Every form of Taxes, in English and in Spanish, at 375×667, 820×1180 and 1440×900: empty, filled and refused by the
// server. Each one keeps its fields in order with their labels, and saving it keeps what the server answers. With
// `TAX_FORM_SHOTS` set to a folder, each capture, the fields of each form and what each save kept go there too, to be
// compared between two versions of the forms.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { pickDay } from './date-time-fields';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { cleanUp, createRule, listReady, pickCombo, searchFor } from './tax-helpers';

const SIZES = [
  { label: '375', width: 375, height: 667 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;

const SHOTS = process.env.TAX_FORM_SHOTS;
const COUNTRY = { en: 'Spain', es: 'España' } as const;
type Language = keyof typeof COUNTRY;

test.beforeEach(cleanUp);
test.afterAll(cleanUp);

async function speaking(context: BrowserContext, language: Language): Promise<void> {
  await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
}

function keep(name: string, data: unknown): void {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

/** The dialog at each size, still, as `<name>-<width>`. */
async function threeSizes(page: Page, name: string): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await capture(page, `${name}-${size.label}`);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      copyFileSync(shot(`${name}-${size.label}`), join(SHOTS, `${name}-${size.label}.png`));
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The fields of the dialog in the order it shows them: the name each one goes by, its label and its placeholder. */
async function fieldsOf(dialog: Locator): Promise<Array<Record<string, string | null>>> {
  return dialog.locator('ion-input, ion-textarea, ion-select, ion-toggle').evaluateAll((controls) =>
    controls
      .filter((control) => !control.closest('ion-popover'))
      .map((control) => ({
        name: control.getAttribute('name'),
        label: (control as HTMLElement & { label?: string }).label ?? control.textContent?.trim() ?? null,
        placeholder: (control as HTMLElement & { placeholder?: string }).placeholder ?? null,
        disabled: String((control as HTMLElement & { disabled?: boolean }).disabled ?? false),
      })),
  );
}

async function opened(page: Page, testid: string): Promise<Locator> {
  const dialog = page.locator(`ion-modal[data-testid=${testid}]`);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(`[data-testid=${testid}-submit]`)).toBeVisible();
  return dialog;
}

async function category(context: BrowserContext, key: string, name: string): Promise<void> {
  const res = await api(context, A, 'POST', '/tax/categories', { key, name });
  expect(res.status, `create category ${key}`).toBe(201);
}

for (const language of ['en', 'es'] as const) {
  test(`tax-forms — ${language}: «New tax category» empty, filled, saved and refused`, async ({ page, context }) => {
    await login(page, A, '/tax/categories');
    await speaking(context, language);
    await page.goto(`${A}/tax/categories`);
    await listReady(page, 'categories');
    await shown(page).locator('[data-testid=tax-categories-add]').click();
    let dialog = await opened(page, 'tax-category-form');
    keep(`category-new-fields-${language}`, await fieldsOf(dialog));
    await threeSizes(page, `category-new-empty-${language}`);

    await dialog.locator('[data-testid=tax-category-form-key] input').fill('e2e.photo_form');
    await dialog.locator('[data-testid=tax-category-form-name] input').fill('E2E photo');
    await dialog.locator('[data-testid=tax-category-form-description]').locator('input, textarea').fill('A category of the photos');
    await threeSizes(page, `category-new-filled-${language}`);
    await dialog.locator('[data-testid=tax-category-form-submit]').click();
    await expect(dialog).toBeHidden();
    const saved = await api<{ rows: unknown[] }>(context, A, 'GET', '/tax/categories?key=e2e.photo_form&status=all');
    keep(`category-new-saved-${language}`, saved.data.rows.map((row) => ({ ...(row as object), id: undefined })));

    await shown(page).locator('[data-testid=tax-categories-add]').click();
    dialog = await opened(page, 'tax-category-form');
    await dialog.locator('[data-testid=tax-category-form-key] input').fill('restaurant.food');
    await dialog.locator('[data-testid=tax-category-form-name] input').fill('E2E photo again');
    await dialog.locator('[data-testid=tax-category-form-submit]').click();
    await expect(dialog.locator('[data-testid=tax-category-form-key] .error-text')).not.toBeEmpty();
    keep(`category-new-refused-${language}`, await dialog.locator('.error-text, [role=alert]').allInnerTexts());
    await threeSizes(page, `category-new-refused-${language}`);
  });

  test(`tax-forms — ${language}: «Edit tax category» filled, saved and missing its name`, async ({ page, context }) => {
    await login(page, A, '/tax/categories');
    await speaking(context, language);
    await category(context, 'e2e.photo_edit', 'E2E photo edit');
    await page.goto(`${A}/tax/categories`);
    await listReady(page, 'categories');
    await searchFor(page, 'categories', 'e2e.photo_edit');
    await rowAction(page, 'tax-categories', 'e2e.photo_edit', 'edit');
    let dialog = await opened(page, 'tax-category-form');
    keep(`category-edit-fields-${language}`, await fieldsOf(dialog));
    await threeSizes(page, `category-edit-filled-${language}`);
    await dialog.locator('[data-testid=tax-category-form-name] input').fill('E2E photo corrected');
    await dialog.locator('[data-testid=tax-category-form-submit]').click();
    await expect(dialog).toBeHidden();
    const saved = await api<{ rows: unknown[] }>(context, A, 'GET', '/tax/categories?key=e2e.photo_edit&status=all');
    keep(`category-edit-saved-${language}`, saved.data.rows.map((row) => ({ ...(row as object), id: undefined })));

    await rowAction(page, 'tax-categories', 'e2e.photo_edit', 'edit');
    dialog = await opened(page, 'tax-category-form');
    await dialog.locator('[data-testid=tax-category-form-name] input').fill('');
    await dialog.locator('[data-testid=tax-category-form-submit]').click();
    await expect(dialog.locator('[data-testid=tax-category-form-name] .error-text')).not.toBeEmpty();
    keep(`category-edit-refused-${language}`, await dialog.locator('.error-text, [role=alert]').allInnerTexts());
    await threeSizes(page, `category-edit-refused-${language}`);
  });

  test(`tax-forms — ${language}: «New category alias» empty, filled, saved and refused`, async ({ page, context }) => {
    await login(page, A, '/tax/aliases');
    await speaking(context, language);
    const taken = await api(context, A, 'POST', '/tax/aliases', { alias: 'e2e photo taken', tax_category_key: 'restaurant.food' });
    expect(taken.status).toBe(201);
    await page.goto(`${A}/tax/aliases`);
    await listReady(page, 'aliases');
    await shown(page).locator('[data-testid=tax-aliases-add]').click();
    let dialog = await opened(page, 'tax-alias-form');
    keep(`alias-new-fields-${language}`, await fieldsOf(dialog));
    await threeSizes(page, `alias-new-empty-${language}`);

    await dialog.locator('[data-testid=tax-alias-form-alias] input').fill('e2e photo');
    await pickCombo(page, dialog, 'tax-alias-form-category', 'restaurant.food', 'restaurant.food');
    await threeSizes(page, `alias-new-filled-${language}`);
    await dialog.locator('[data-testid=tax-alias-form-submit]').click();
    await expect(dialog).toBeHidden();
    const saved = await api<{ rows: unknown[] }>(context, A, 'GET', '/tax/aliases?alias=e2e%20photo&limit=100');
    keep(
      `alias-new-saved-${language}`,
      saved.data.rows.filter((row) => (row as { alias: string }).alias === 'e2e photo').map((row) => ({ ...(row as object), id: undefined })),
    );

    await shown(page).locator('[data-testid=tax-aliases-add]').click();
    dialog = await opened(page, 'tax-alias-form');
    await dialog.locator('[data-testid=tax-alias-form-alias] input').fill('e2e photo taken');
    await pickCombo(page, dialog, 'tax-alias-form-category', 'restaurant.food', 'restaurant.food');
    await dialog.locator('[data-testid=tax-alias-form-submit]').click();
    await expect(dialog.locator('[data-testid=tax-alias-form-alias] .error-text')).not.toBeEmpty();
    keep(`alias-new-refused-${language}`, await dialog.locator('.error-text, [role=alert]').allInnerTexts());
    await threeSizes(page, `alias-new-refused-${language}`);
  });

  test(`tax-forms — ${language}: «New tax rule» empty, filled, saved and refused`, async ({ page, context }) => {
    await login(page, A, '/tax/rules');
    await speaking(context, language);
    await category(context, 'e2e.photo_rule', 'E2E photo rule');
    await page.goto(`${A}/tax/rules`);
    await listReady(page, 'rules');
    await shown(page).locator('[data-testid=tax-rules-add]').click();
    let dialog = await opened(page, 'tax-rule-form');
    keep(`rule-new-fields-${language}`, await fieldsOf(dialog));
    await threeSizes(page, `rule-new-empty-${language}`);

    async function fill(region: string): Promise<void> {
      await pickCombo(page, dialog, 'tax-rule-form-country_code', COUNTRY[language], 'ES');
      await dialog.locator('[data-testid=tax-rule-form-region_code] input').fill(region);
      await pickCombo(page, dialog, 'tax-rule-form-tax_category_key', 'e2e.photo_rule', 'e2e.photo_rule');
      await dialog.locator('[data-testid=tax-rule-form-rate_pct] input').fill('7');
      await dialog.locator('[data-testid=tax-rule-form-regime_key] input').fill('01');
      await pickDay(page, dialog.locator('[data-testid=tax-rule-form-valid_from]'), '2027-06-01');
    }
    await fill('ES-CN');
    await threeSizes(page, `rule-new-filled-${language}`);
    await dialog.locator('[data-testid=tax-rule-form-submit]').click();
    await expect(dialog).toBeHidden();
    const saved = await api<{ rows: unknown[] }>(context, A, 'GET', '/tax/rules?tax_category_key=e2e.photo_rule&status=all&limit=100');
    keep(`rule-new-saved-${language}`, saved.data.rows.map((row) => ({ ...(row as object), id: undefined })));

    await shown(page).locator('[data-testid=tax-rules-add]').click();
    dialog = await opened(page, 'tax-rule-form');
    await fill('PT-11');
    await dialog.locator('[data-testid=tax-rule-form-submit]').click();
    await expect(dialog.locator('[data-testid=tax-rule-form-region_code] .error-text')).not.toBeEmpty();
    keep(`rule-new-refused-${language}`, await dialog.locator('.error-text, [role=alert]').allInnerTexts());
    await threeSizes(page, `rule-new-refused-${language}`);
  });

  test(`tax-forms — ${language}: «End this tax rule» empty, filled, saved and refused`, async ({ page, context }) => {
    await login(page, A, '/tax/rules');
    await speaking(context, language);
    await category(context, 'e2e.photo_end', 'E2E photo end');
    const rule = await createRule(context, { country_code: 'ES', tax_category_key: 'e2e.photo_end', rate_pct: 10, valid_from: '2027-03-01' });
    await page.goto(`${A}/tax/rules`);
    await listReady(page, 'rules');
    await searchFor(page, 'rules', 'E2E photo end');
    await rowAction(page, 'tax-rules', rule.id, 'end');
    let dialog = await opened(page, 'tax-rule-end');
    keep(`rule-end-fields-${language}`, await fieldsOf(dialog));
    await threeSizes(page, `rule-end-empty-${language}`);

    await pickDay(page, dialog.locator('[data-testid=tax-rule-end-valid_to]'), '2027-12-31');
    await threeSizes(page, `rule-end-filled-${language}`);
    await dialog.locator('[data-testid=tax-rule-end-submit]').click();
    await expect(dialog).toBeHidden();
    const saved = await api<{ rows: unknown[] }>(context, A, 'GET', '/tax/rules?tax_category_key=e2e.photo_end&status=all&limit=100');
    keep(`rule-end-saved-${language}`, saved.data.rows.map((row) => ({ ...(row as object), id: undefined })));

    await rowAction(page, 'tax-rules', rule.id, 'end');
    dialog = await opened(page, 'tax-rule-end');
    await pickDay(page, dialog.locator('[data-testid=tax-rule-end-valid_to]'), '2027-02-01');
    await dialog.locator('[data-testid=tax-rule-end-submit]').click();
    await expect(dialog.locator('[data-testid=tax-rule-end-valid_to] .error-text')).not.toBeEmpty();
    keep(`rule-end-refused-${language}`, await dialog.locator('.error-text, [role=alert]').allInnerTexts());
    await threeSizes(page, `rule-end-refused-${language}`);
  });
}
