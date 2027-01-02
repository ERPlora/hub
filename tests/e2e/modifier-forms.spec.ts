// Every form and window of Modifiers, in English and in Spanish, at 375×667, 820×1180 and 1440×900: the group new and
// edited with what it applies to, the sheet of a group, and its options new and edited, each empty, filled and refused
// by the server. With `MODIFIER_FORM_SHOTS` set to a folder, each capture, the fields of each form, what each save kept
// and the messages of each refusal go there too, to be compared between two versions of the forms. Every value typed is
// fixed, so two runs paint the same.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { dialog, pickCombo } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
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

const SHOTS = process.env.MODIFIER_FORM_SHOTS;
type Language = 'en' | 'es';
const DECIMAL = { en: '.', es: ',' } as const;
const PREFIX = 'E2E MF';
const SKU = 'E2E-MF-BURGER';
const PRODUCT = `${PREFIX} burger`;
const CATEGORY = `${PREFIX} mains`;
const TAX = /(Product — generic|Producto — general)/;

const OWN_GROUPS = `select id from modifier_modifiergroup where name like '${PREFIX} %'`;

function forget(): void {
  psql(
    [
      `delete from modifier_modifierlink where group_id in (${OWN_GROUPS})`,
      `delete from modifier_modifieroption where group_id in (${OWN_GROUPS})`,
      `delete from modifier_modifiergroup where name like '${PREFIX} %'`,
      `delete from inventory_productcategory where product_id in (select id from inventory_product where sku = '${SKU}')`,
      `delete from inventory_stockmovement where product_id in (select id from inventory_product where sku = '${SKU}')`,
      `delete from inventory_product where sku = '${SKU}'`,
      `delete from inventory_category where name = '${CATEGORY}'`,
    ].join('; '),
  );
}

test.beforeEach(forget);
test.afterAll(forget);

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
  return form.locator('ion-input, ion-select, ion-toggle, ion-checkbox, ion-textarea').evaluateAll((controls) =>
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
        };
      }),
  );
}

const refusals = (form: Locator): Promise<string[]> => form.locator('.error-text, [role=alert], [data-testid$=-error]').allInnerTexts();
const inputOf = (scope: Locator, testid: string): Locator => scope.locator(`[data-testid="${testid}"]`).locator('input, textarea').first();

async function opened(page: Page, testid: string): Promise<Locator> {
  const shownDialog = dialog(page, testid);
  await expect(shownDialog).toBeVisible();
  await expect(shownDialog.locator(`[data-testid=${testid}-submit]`)).toBeVisible();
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
  expect(form.locator('.error-text:not(:empty), [role=alert]:not(:empty), [data-testid$=-error]:not(:empty)').first()).toBeVisible();

/** Marks `text` in a multiple select of the group form: its popover of checkboxes stays open until closed. */
async function markInSelect(page: Page, select: Locator, text: string): Promise<void> {
  await select.click();
  const popover = page.locator('ion-popover:visible').last();
  await popover.locator('ion-checkbox').filter({ hasText: text }).first().click();
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();
}

/** The group form once its «Applies to» read the catalog. */
async function groupForm(page: Page): Promise<Locator> {
  const form = await opened(page, 'modifier-group-form');
  await expect(form.locator('[data-testid=modifier-group-form-applies]')).toHaveAttribute('aria-busy', 'false');
  return form;
}

/** The option form once the business said its money: «Create» / «Save» wait for it. */
async function optionForm(page: Page): Promise<Locator> {
  const form = await opened(page, 'modifier-option-form');
  await expect(form.locator('[data-testid=modifier-option-form-submit]:not([disabled])')).toBeVisible();
  return form;
}

async function makeGroup(context: BrowserContext, fields: Record<string, unknown>, options: Record<string, unknown>[] = []): Promise<string> {
  const made = await api<{ id: string }>(context, A, 'POST', '/modifier/groups', fields);
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  for (const option of options) {
    const res = await api(context, A, 'POST', '/modifier/options', { group_id: made.data.id, price_delta: 0, ...option });
    expect(res.status, JSON.stringify(res.data)).toBe(201);
  }
  return made.data.id;
}

async function groupId(context: BrowserContext, name: string): Promise<string> {
  const res = await api<{ id: string }>(context, A, 'GET', `/modifier/groups/detail?group=${encodeURIComponent(name)}`);
  expect(res.status, name).toBe(200);
  return res.data.id;
}

const MOVING = { id: undefined, group_id: undefined, created_at: undefined, updated_at: undefined };

/** What the server keeps of the group `name` and what it applies to, without what changes from one run to the next. */
async function keptGroup(context: BrowserContext, name: string): Promise<Record<string, unknown>> {
  const id = await groupId(context, name);
  const group = await api<Record<string, unknown>>(context, A, 'GET', `/modifier/groups/detail?id=${id}`);
  const links = await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/modifier/links?group_id=${id}`);
  const applies = links.data.rows.map((row) => [row.target_kind, row.product_name ?? row.category_name]).sort();
  return { ...group.data, ...MOVING, applies };
}

async function keptOption(context: BrowserContext, group: string, name: string): Promise<Record<string, unknown>> {
  const res = await api<{ rows: Record<string, unknown>[] }>(context, A, 'GET', `/modifier/options?group_id=${group}`);
  const row = res.data.rows.find((one) => one.name === name);
  expect(row, name).toBeTruthy();
  return { ...row, ...MOVING };
}

const groupsReady = (page: Page) =>
  shown(page).locator('[data-testid=modifier-groups-row], [data-testid=modifier-groups-empty]').first().waitFor({ state: 'visible' });

async function searchGroups(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=modifier-groups-search] input').fill(PREFIX);
  await groupsReady(page);
}

async function editGroup(page: Page, id: string): Promise<Locator> {
  await searchGroups(page);
  await rowAction(page, 'modifier-groups', id, 'edit');
  return groupForm(page);
}

const sheet = (page: Page): Locator => dialog(page, 'modifier-sheet');

async function onOption(page: Page, name: string, action: string): Promise<void> {
  const row = sheet(page).locator('[data-testid=modifier-sheet-options-row]').filter({ hasText: name }).first();
  await rowAction(page, 'modifier-sheet-options', (await row.getAttribute('data-id')) ?? '', action, sheet(page));
}

for (const language of ['en', 'es'] as const) {
  test(`modifier-forms — ${language}: a group new and edited, empty, filled, saved and refused, with what it applies to`, async ({
    page,
    context,
  }) => {
    await signedIn(page, context, language, '/modifier/groups', async () => {
      const product = await api(context, A, 'POST', '/inventory/products', { name: PRODUCT, sku: SKU, price: 800, tax_category_key: 'restaurant.food' });
      expect(product.status, JSON.stringify(product.data)).toBe(201);
      expect((await api(context, A, 'POST', '/inventory/categories', { name: CATEGORY })).status).toBe(201);
      await makeGroup(context, { name: `${PREFIX} taken`, max_choices: 3, sort_order: 9 }, [
        { name: 'Cheese', is_default: true },
        { name: 'Bacon', is_default: true },
      ]);
    });
    await searchGroups(page);
    await shown(page).locator('[data-testid=modifier-groups-add]').click();
    let form = await groupForm(page);
    keep(`group-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `group-new-empty-${language}`);

    const name = `${PREFIX} sauces`;
    await inputOf(form, 'modifier-group-form-name').fill(name);
    await inputOf(form, 'modifier-group-form-kitchen_name').fill('SAUCE');
    await inputOf(form, 'modifier-group-form-min_choices').fill('1');
    await inputOf(form, 'modifier-group-form-max_choices').fill('2');
    await form.locator('[data-testid=modifier-group-form-allow_repeat]').click();
    await inputOf(form, 'modifier-group-form-sort_order').fill('5');
    await markInSelect(page, form.locator('[data-testid=modifier-group-form-categories]'), CATEGORY);
    await markInSelect(page, form.locator('[data-testid=modifier-group-form-products]'), PRODUCT);
    await threeSizes(page, `group-new-filled-${language}`);
    await threeSizes(page, `group-new-filled-end-${language}`, form.locator('[data-testid=modifier-group-form-products]'));
    await submit(form, 'modifier-group-form');
    await expect(form).toBeHidden();
    keep(`group-new-saved-${language}`, await keptGroup(context, name));

    await shown(page).locator('[data-testid=modifier-groups-add]').click();
    form = await groupForm(page);
    await inputOf(form, 'modifier-group-form-name').fill(`${PREFIX} TAKEN`);
    await inputOf(form, 'modifier-group-form-max_choices').fill('4');
    await submit(form, 'modifier-group-form');
    await refused(form);
    keep(`group-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `group-new-refused-${language}`);
    await discarded(page, form, 'modifier-group-form');

    const id = await groupId(context, name);
    form = await editGroup(page, id);
    keep(`group-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `group-edit-filled-${language}`);
    await threeSizes(page, `group-edit-filled-end-${language}`, form.locator('[data-testid=modifier-group-form-products]'));
    await inputOf(form, 'modifier-group-form-kitchen_name').fill('SAUCES');
    await inputOf(form, 'modifier-group-form-sort_order').fill('');
    await submit(form, 'modifier-group-form');
    await expect(form).toBeHidden();
    keep(`group-edit-saved-${language}`, await keptGroup(context, name));

    form = await editGroup(page, id);
    await inputOf(form, 'modifier-group-form-min_choices').fill('3');
    await submit(form, 'modifier-group-form');
    await refused(form);
    keep(`group-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `group-edit-refused-${language}`);
    await discarded(page, form, 'modifier-group-form');

    form = await editGroup(page, await groupId(context, `${PREFIX} taken`));
    await inputOf(form, 'modifier-group-form-max_choices').fill('1');
    await submit(form, 'modifier-group-form');
    await refused(form);
    keep(`group-edit-refused-defaults-${language}`, await refusals(form));
    await threeSizes(page, `group-edit-refused-defaults-${language}`);
    await discarded(page, form, 'modifier-group-form');
  });

  test(`modifier-forms — ${language}: the sheet of a group, and its options new and edited, empty, filled, saved and refused`, async ({
    page,
    context,
  }) => {
    let group = '';
    await signedIn(page, context, language, '/modifier/groups', async () => {
      group = await makeGroup(context, { name: `${PREFIX} dips`, max_choices: 2 }, [
        { name: 'Ketchup', is_default: true, kitchen_name: '+KETCHUP' },
        { name: 'Mayo', is_default: true, price_delta: 30 },
      ]);
    });
    await searchGroups(page);
    await shown(page).locator(`[data-testid=modifier-groups-row][data-id="${group}"] > th`).click();
    await expect(sheet(page)).toBeVisible();
    await expect(sheet(page).locator('[data-testid=modifier-sheet-options-row]')).toHaveCount(2);
    await threeSizes(page, `sheet-${language}`);

    await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
    let form = await optionForm(page);
    keep(`option-new-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `option-new-empty-${language}`);
    await threeSizes(page, `option-new-empty-end-${language}`, form.locator('[data-testid=modifier-option-form-sort_order]'));

    await inputOf(form, 'modifier-option-form-name').fill('Cheese');
    await inputOf(form, 'modifier-option-form-kitchen_name').fill('+CHEESE');
    await inputOf(form, 'modifier-option-form-price_delta').fill(`1${DECIMAL[language]}50`);
    await pickCombo(page, form.locator('[data-testid=modifier-option-form-tax_category_key]'), 'generic', TAX);
    await form.locator('[data-testid=modifier-option-form-allergens-milk] ion-checkbox').click();
    await inputOf(form, 'modifier-option-form-sort_order').fill('3');
    await threeSizes(page, `option-new-filled-${language}`);
    await threeSizes(page, `option-new-filled-end-${language}`, form.locator('[data-testid=modifier-option-form-sort_order]'));
    await submit(form, 'modifier-option-form');
    await expect(form).toBeHidden();
    keep(`option-new-saved-${language}`, await keptOption(context, group, 'Cheese'));

    await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
    form = await optionForm(page);
    await inputOf(form, 'modifier-option-form-name').fill('Mustard');
    await form.locator('[data-testid=modifier-option-form-is_default]').click();
    await submit(form, 'modifier-option-form');
    await refused(form);
    keep(`option-new-refused-${language}`, await refusals(form));
    await threeSizes(page, `option-new-refused-${language}`, form.locator('[data-testid=modifier-option-form-is_default]'));
    await discarded(page, form, 'modifier-option-form');

    await onOption(page, 'Cheese', 'edit');
    form = await optionForm(page);
    keep(`option-edit-fields-${language}`, await fieldsOf(form));
    await threeSizes(page, `option-edit-filled-${language}`);
    await threeSizes(page, `option-edit-filled-end-${language}`, form.locator('[data-testid=modifier-option-form-sort_order]'));
    await inputOf(form, 'modifier-option-form-price_delta').fill('2');
    await inputOf(form, 'modifier-option-form-kitchen_name').fill('');
    await submit(form, 'modifier-option-form');
    await expect(form).toBeHidden();
    keep(`option-edit-saved-${language}`, await keptOption(context, group, 'Cheese'));

    await onOption(page, 'Cheese', 'edit');
    form = await optionForm(page);
    await inputOf(form, 'modifier-option-form-name').fill('ketchup');
    await submit(form, 'modifier-option-form');
    await refused(form);
    keep(`option-edit-refused-${language}`, await refusals(form));
    await threeSizes(page, `option-edit-refused-${language}`);
    await discarded(page, form, 'modifier-option-form');
  });
}
