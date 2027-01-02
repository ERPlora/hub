// Every form of Price lists, in English and in Spanish, at 375×667, 820×1180 and 1440×900: the price list new and
// edited, the price of an article new and edited, and the discount rule new (by amount and by tiers) and edited, each
// empty, filled and refused by the server. With `PRICING_FORM_SHOTS` set to a folder, each capture, the fields of each
// form, what each save kept and the messages of each refusal go there too, to be compared between two versions of the
// forms. Every value typed is fixed, so two runs paint the same.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { localDay, pickDay } from './date-time-fields';
import { api } from './hub-api';
import { pickCombo } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { choose, dialog, openDiscounts, ready } from './pricing-helpers';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { dismissToasts } from './toast-helpers';
import { discardChanges } from './unsaved-back-helpers';

const SIZES = [
  { label: '375', width: 375, height: 667 },
  { label: '820', width: 820, height: 1180 },
  { label: '1440', width: 1440, height: 900 },
] as const;

const SHOTS = process.env.PRICING_FORM_SHOTS;
type Language = 'en' | 'es';
const DECIMAL = { en: '.', es: ',' } as const;
// Apart from the «E2EPF» of the other pricing specs, whose clean-up would remove these records while they run.
const CODE = 'E2EPRF';
const TAG = 'E2E PRF';
const GROUP = `${TAG} members`;
const WORDS = {
  en: { included: 'Tax included', fixed: 'Amount per unit', tiered: 'Tiered', product: 'A product' },
  es: { included: 'Impuesto incluido', fixed: 'Importe por unidad', tiered: 'Por tramos', product: 'Un producto' },
} as const;

function forget(): void {
  const products = `select id from inventory_product where sku like '${CODE}-%'`;
  psql(
    [
      `delete from pricing_priceitem where price_list_id in (select id from pricing_pricelist where code like '${CODE}%') or product_id in (${products})`,
      `delete from pricing_pricelist where code like '${CODE}%'`,
      `delete from pricing_discountrule where code like '${CODE}%'`,
      `delete from inventory_stockmovement where product_id in (${products})`,
      `delete from inventory_productcategory where product_id in (${products})`,
      `delete from inventory_product where sku like '${CODE}-%'`,
      `delete from customer_customergroup where name like '${TAG}%'`,
    ].join('; '),
  );
}

test.beforeEach(forget);
test.afterAll(forget);

async function post<T>(context: BrowserContext, path: string, body: unknown): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(201);
  return res.data;
}

/** Signed in on `path` in `language`, with what `before` makes through the API already there. */
async function signedIn(page: Page, context: BrowserContext, language: Language, path: string, before?: () => Promise<unknown>): Promise<void> {
  await login(page, A, path);
  await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
  await before?.();
  await page.goto(`${A}${path}`);
}

function keep(name: string, data: unknown): void {
  if (!SHOTS) return;
  mkdirSync(SHOTS, { recursive: true });
  writeFileSync(join(SHOTS, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

/** The screen at each size, still, as `<name>-<width>`, without the toast of the last save; with `focus`, scrolled
 *  first until it is in view. */
async function threeSizes(page: Page, name: string, focus?: Locator): Promise<void> {
  await dismissToasts(page);
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    if (focus) await focus.scrollIntoViewIfNeeded();
    await capture(page, `${name}-${size.label}`);
    if (SHOTS) {
      mkdirSync(SHOTS, { recursive: true });
      copyFileSync(shot(`${name}-${size.label}`), join(SHOTS, `${name}-${size.label}.png`));
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** The controls of a form in the order it shows them: the name each one goes by, its label, its placeholder, its
 *  helper, its longest text and whether it can change. */
async function fieldsOf(form: Locator): Promise<Array<Record<string, string | null>>> {
  return form.locator('ion-input, ion-select, ion-toggle, ion-checkbox, ion-textarea, ion-segment').evaluateAll((controls) =>
    controls
      .filter((control) => !control.closest('ion-popover'))
      .map((control) => {
        const one = control as HTMLElement & Record<string, unknown>;
        const said = (key: string) => (one[key] === undefined || one[key] === null ? null : String(one[key]));
        return {
          control: control.tagName.toLowerCase(),
          name: control.getAttribute('name'),
          label: said('label') ?? (control.textContent?.trim() || null),
          placeholder: said('placeholder'),
          helper: said('helperText'),
          maxlength: said('maxlength'),
          disabled: said('disabled'),
          value: said('value') ?? said('checked'),
        };
      }),
  );
}

const refusals = (form: Locator): Promise<string[]> => form.locator('.error-text, [role=alert], [data-testid$=-error], .pricing-form__error').allInnerTexts();
const inputOf = (scope: Locator, testid: string): Locator => scope.locator(`[data-testid="${testid}"]`).locator('input, textarea').first();

async function opened(page: Page, testid: string): Promise<Locator> {
  const shownDialog = dialog(page, testid);
  await expect(shownDialog).toBeVisible();
  await expect(shownDialog.locator(`[data-testid=${testid}-submit]:not([disabled])`)).toBeVisible();
  return shownDialog;
}

const submit = (form: Locator, testid: string): Promise<void> => form.locator(`[data-testid=${testid}-submit]`).click();

/** «Cancel» on the window `testid` with something typed in it: it asks first, and the changes are discarded. */
async function discarded(page: Page, form: Locator, testid: string): Promise<void> {
  await discardChanges(page, () => form.locator(`[data-testid=${testid}-cancel]`).click());
  await expect(form).toBeHidden();
}

/** The window's refusal, said under a field or on top of it. */
const refused = (form: Locator): Promise<void> =>
  expect(form.locator('.error-text:not(:empty), [role=alert]:not(:empty), [data-testid$=-error]:not(:empty), .pricing-form__error').first()).toBeVisible();

/** What the server keeps, without what changes from one run to the next. */
function still(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([key]) => !/(^id|_id|_at)$/.test(key)));
}

async function detail(context: BrowserContext, path: string, id: string): Promise<Record<string, unknown>> {
  const res = await api<Record<string, unknown>>(context, A, 'GET', `${path}?id=${id}`);
  expect(res.status, path).toBe(200);
  return still(res.data);
}

const listId = (code: string): string => psql(`select id from pricing_pricelist where code = '${code}'`);
const ruleId = (code: string): string => psql(`select id from pricing_discountrule where code = '${code}'`);

async function searchIn(page: Page, table: string, text: string): Promise<void> {
  await shown(page).locator(`[data-testid=${table}-search] input`).fill(text);
  await shown(page).locator(`[data-testid=${table}-row]`).first().waitFor({ state: 'visible' });
}

for (const language of ['en', 'es'] as const) {
  const words = WORDS[language];

  test(`pricing-forms — ${language}: a price list new and edited, empty, filled, saved and refused`, async ({ page, context }) => {
    await signedIn(page, context, language, '/pricing/lists', async () => {
      await post(context, '/customer/groups', { name: GROUP });
      await post(context, '/pricing/price_lists', { code: `${CODE}TAKEN`, name: `${TAG} taken` });
    });
    await ready(page, 'pricing-lists');
    await shown(page).locator('[data-testid=pricing-lists-add]').click();
    let form = await opened(page, 'pricing-list-form');
    keep(`list-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `list-new-empty-${language}`);

    const code = `${CODE}LIST`;
    await inputOf(form, 'pricing-list-form-code').fill(code);
    await inputOf(form, 'pricing-list-form-name').fill(`${TAG} wholesale`);
    await choose(page, form.locator('[data-testid=pricing-list-form-tax]'), words.included);
    await pickCombo(page, form.locator('[data-testid=pricing-list-form-group]'), TAG, GROUP);
    await pickDay(page, form.locator('[data-testid=pricing-list-form-valid_from]'), localDay(1));
    await pickDay(page, form.locator('[data-testid=pricing-list-form-valid_until]'), localDay(20));
    keep(`list-new-filled-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `list-new-filled-${language}`);
    await submit(form, 'pricing-list-form');
    await expect(form).toBeHidden();
    keep(`list-new-saved-${language}`, await detail(context, '/pricing/price_lists/detail', listId(code)));

    await shown(page).locator('[data-testid=pricing-lists-add]').click();
    form = await opened(page, 'pricing-list-form');
    await inputOf(form, 'pricing-list-form-code').fill(`${CODE}taken`);
    await inputOf(form, 'pricing-list-form-name').fill(`${TAG} again`);
    await submit(form, 'pricing-list-form');
    await refused(form);
    keep(`list-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `list-new-refused-${language}`);
    await discarded(page, form, 'pricing-list-form');

    const id = listId(code);
    await searchIn(page, 'pricing-lists', CODE);
    await rowAction(page, 'pricing-lists', id, 'edit');
    form = await opened(page, 'pricing-list-form');
    keep(`list-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `list-edit-filled-${language}`);
    await inputOf(form, 'pricing-list-form-name').fill(`${TAG} wholesale 2`);
    await submit(form, 'pricing-list-form');
    await expect(form).toBeHidden();
    keep(`list-edit-saved-${language}`, await detail(context, '/pricing/price_lists/detail', id));

    await rowAction(page, 'pricing-lists', id, 'edit');
    form = await opened(page, 'pricing-list-form');
    await inputOf(form, 'pricing-list-form-code').fill(`${CODE}TAKEN`);
    await submit(form, 'pricing-list-form');
    await refused(form);
    keep(`list-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `list-edit-refused-${language}`);
    await discarded(page, form, 'pricing-list-form');
  });

  test(`pricing-forms — ${language}: the price of an article new and edited, empty, filled, saved and refused`, async ({ page, context }) => {
    let list = '';
    let product = '';
    await signedIn(page, context, language, '/pricing/lists', async () => {
      list = (await post<{ id: string }>(context, '/pricing/price_lists', { code: `${CODE}ITEMS`, name: `${TAG} items` })).id;
      const made = await post<{ id: string }>(context, '/inventory/products', {
        name: `${TAG} gel`,
        sku: `${CODE}-GEL`,
        price: 1000,
        tax_category_key: 'product.generic',
      });
      product = made.id;
      await post(context, '/pricing/price_items', { price_list_id: list, product_id: product, price: 900, min_quantity: '5' });
    });
    await page.goto(`${A}/pricing/lists/${list}`);
    await ready(page, 'pricing-items');
    await shown(page).locator('[data-testid=pricing-items-add]').click();
    let form = await opened(page, 'pricing-item-form');
    keep(`item-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `item-new-empty-${language}`);

    await pickCombo(page, form.locator('[data-testid=pricing-item-form-article]'), `${CODE}-GEL`, `${TAG} gel`);
    await inputOf(form, 'pricing-item-form-min_quantity').fill('10');
    await inputOf(form, 'pricing-item-form-price').fill(`8${DECIMAL[language]}50`);
    await threeSizes(page, `item-new-filled-${language}`);
    await submit(form, 'pricing-item-form');
    await expect(form).toBeHidden();
    const items = async () =>
      (await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/pricing/price_items?price_list_id=${list}`)).data.rows.map(still);
    keep(`item-new-saved-${language}`, await items());

    await shown(page).locator('[data-testid=pricing-items-add]').click();
    form = await opened(page, 'pricing-item-form');
    await pickCombo(page, form.locator('[data-testid=pricing-item-form-article]'), `${CODE}-GEL`, `${TAG} gel`);
    await inputOf(form, 'pricing-item-form-min_quantity').fill('5');
    await inputOf(form, 'pricing-item-form-price').fill('7');
    await submit(form, 'pricing-item-form');
    await refused(form);
    keep(`item-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `item-new-refused-${language}`);
    await discarded(page, form, 'pricing-item-form');

    const item = psql(`select id from pricing_priceitem where price_list_id = '${list}' and min_quantity = 10`);
    await rowAction(page, 'pricing-items', item, 'edit');
    form = await opened(page, 'pricing-item-form');
    keep(`item-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `item-edit-filled-${language}`);
    await inputOf(form, 'pricing-item-form-price').fill(`8${DECIMAL[language]}25`);
    await submit(form, 'pricing-item-form');
    await expect(form).toBeHidden();
    keep(`item-edit-saved-${language}`, await items());

    await rowAction(page, 'pricing-items', item, 'edit');
    form = await opened(page, 'pricing-item-form');
    await inputOf(form, 'pricing-item-form-min_quantity').fill('5');
    await submit(form, 'pricing-item-form');
    await refused(form);
    keep(`item-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `item-edit-refused-${language}`);
    await discarded(page, form, 'pricing-item-form');
  });

  test(`pricing-forms — ${language}: a discount rule new and edited, empty, filled, saved and refused`, async ({ page, context }) => {
    await signedIn(page, context, language, '/pricing/lists?view=rules', async () => {
      await post(context, '/customer/groups', { name: GROUP });
      await post(context, '/inventory/products', { name: `${TAG} comb`, sku: `${CODE}-CMB`, price: 300, tax_category_key: 'product.generic' });
      await post(context, '/pricing/rules', { code: `${CODE}TAKEN`, name: `${TAG} taken`, rule_type: 'percent', percent: '5' });
    });
    await openDiscounts(page);
    await shown(page).locator('[data-testid=pricing-rules-add]').click();
    let form = await opened(page, 'pricing-rule-form');
    keep(`rule-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `rule-new-empty-${language}`);
    await threeSizes(page, `rule-new-empty-end-${language}`, form.locator('[data-testid=pricing-rule-form-valid_until]'));

    const code = `${CODE}RULE`;
    await inputOf(form, 'pricing-rule-form-code').fill(code);
    await inputOf(form, 'pricing-rule-form-name').fill(`${TAG} fifty off`);
    await choose(page, form.locator('[data-testid=pricing-rule-form-rule_type]'), words.fixed);
    await inputOf(form, 'pricing-rule-form-amount').fill(`0${DECIMAL[language]}50`);
    await choose(page, form.locator('[data-testid=pricing-rule-form-applies_to]'), words.product);
    await pickCombo(page, form.locator('[data-testid=pricing-rule-form-target]'), `${CODE}-CMB`, `${TAG} comb`);
    await pickCombo(page, form.locator('[data-testid=pricing-rule-form-group]'), TAG, GROUP);
    await inputOf(form, 'pricing-rule-form-min_quantity').fill('2');
    await inputOf(form, 'pricing-rule-form-priority').fill('50');
    await pickDay(page, form.locator('[data-testid=pricing-rule-form-valid_from]'), localDay(1));
    keep(`rule-new-filled-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `rule-new-filled-${language}`);
    await threeSizes(page, `rule-new-filled-end-${language}`, form.locator('[data-testid=pricing-rule-form-valid_until]'));
    await submit(form, 'pricing-rule-form');
    await expect(form).toBeHidden();
    keep(`rule-new-saved-${language}`, await detail(context, '/pricing/rules/detail', ruleId(code)));

    await shown(page).locator('[data-testid=pricing-rules-add]').click();
    form = await opened(page, 'pricing-rule-form');
    await inputOf(form, 'pricing-rule-form-code').fill(`${CODE}TIERS`);
    await inputOf(form, 'pricing-rule-form-name').fill(`${TAG} volume`);
    await choose(page, form.locator('[data-testid=pricing-rule-form-rule_type]'), words.tiered);
    await inputOf(form, 'pricing-rule-form-tier-0-min_quantity').fill('6');
    await inputOf(form, 'pricing-rule-form-tier-0-percent').fill('10');
    await form.locator('[data-testid=pricing-rule-form-add-tier]').click();
    await inputOf(form, 'pricing-rule-form-tier-1-min_quantity').fill('3');
    await inputOf(form, 'pricing-rule-form-tier-1-percent').fill('15');
    await threeSizes(page, `rule-tiers-filled-${language}`);
    await submit(form, 'pricing-rule-form');
    await refused(form);
    keep(`rule-tiers-refused-${language}`, await refusals(form));
    await threeSizes(page, `rule-tiers-refused-${language}`, form.locator('[data-testid=pricing-rule-form-tiers]'));
    await discarded(page, form, 'pricing-rule-form');

    await shown(page).locator('[data-testid=pricing-rules-add]').click();
    form = await opened(page, 'pricing-rule-form');
    await inputOf(form, 'pricing-rule-form-code').fill(`${CODE}taken`);
    await inputOf(form, 'pricing-rule-form-name').fill(`${TAG} again`);
    await inputOf(form, 'pricing-rule-form-percent').fill('10');
    await submit(form, 'pricing-rule-form');
    await refused(form);
    keep(`rule-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `rule-new-refused-${language}`);
    await discarded(page, form, 'pricing-rule-form');

    const id = ruleId(code);
    await searchIn(page, 'pricing-rules', CODE);
    await rowAction(page, 'pricing-rules', id, 'edit');
    form = await opened(page, 'pricing-rule-form');
    keep(`rule-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `rule-edit-filled-${language}`);
    await threeSizes(page, `rule-edit-filled-end-${language}`, form.locator('[data-testid=pricing-rule-form-valid_until]'));
    await inputOf(form, 'pricing-rule-form-priority').fill('40');
    await inputOf(form, 'pricing-rule-form-min_quantity').fill('');
    await submit(form, 'pricing-rule-form');
    await expect(form).toBeHidden();
    keep(`rule-edit-saved-${language}`, await detail(context, '/pricing/rules/detail', id));

    await rowAction(page, 'pricing-rules', id, 'edit');
    form = await opened(page, 'pricing-rule-form');
    await inputOf(form, 'pricing-rule-form-code').fill(`${CODE}TAKEN`);
    await submit(form, 'pricing-rule-form');
    await refused(form);
    keep(`rule-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `rule-edit-refused-${language}`);
    await discarded(page, form, 'pricing-rule-form');
  });
}
