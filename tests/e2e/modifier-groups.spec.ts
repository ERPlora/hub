// flow: MODIFIER-F01, MODIFIER-F02, MODIFIER-F03, MODIFIER-F04, MODIFIER-F05, MODIFIER-F11 — Modifiers in Chrome
// (apps/modifier/WORKBOOK.md) on hub `a` with the real Inventory and Taxes apps (no doubles), one test per flow:
// the owner finds the groups by their rule (F01; the employee reads them and their sheet with nothing that changes
// them), creates one from «New group» (F02; a taken name is refused under Name), edits it (F03; a maximum below its
// defaults is refused under Maximum) and deletes it after a confirmation that says what goes with it, adds, edits and
// deletes the options of its sheet (F04: a supplement, a discount with the ± key, a soft drink with its own tax
// category; one default too many is refused under «Chosen by default» until it is switched off), applies it from its form to a product and to a category, then stops applying it to the product (F05), and marks the allergens an option adds to the dish, which the sheet says under its name (F11). Each screen
// in 390×844, 834×1112 and 1440×900. Its data are named `E2E Mod …` / `E2E-MOD-…`
// and `afterAll` deletes exactly them.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { hostPage, login } from './login';
import { expectInOpenedRow, ONE_LOOK } from './opened-row';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { painted, untilStill } from './still';
import { rowAction } from './service-helpers';
import { discardChanges } from './unsaved-back-helpers';

const STAMP = Date.now().toString(36).toUpperCase();
const SKU = `E2E-MOD-${STAMP}`;
const PRODUCT = `E2E Burger ${STAMP}`;
const CATEGORY = `E2E Mod ${STAMP}`;
/** Every group of this spec is named `E2E Mod <what> <STAMP>`. */
const named = (what: string) => `E2E Mod ${what} ${STAMP}`;

const SIZES = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
];

const OWN_GROUPS = "select id from modifier_modifiergroup where name like 'E2E Mod %'";
const OWN_PRODUCTS = "select id from inventory_product where sku like 'E2E-MOD-%'";
const OWN_CATEGORIES = "select id from inventory_category where name like 'E2E Mod %'";

function cleanUp(): void {
  psql(
    [
      `delete from modifier_modifierlink where group_id in (${OWN_GROUPS}) or product_id in (${OWN_PRODUCTS}) or category_id in (${OWN_CATEGORIES})`,
      `delete from modifier_modifieroption where group_id in (${OWN_GROUPS})`,
      "delete from modifier_modifiergroup where name like 'E2E Mod %'",
      `delete from inventory_stockmovement where product_id in (${OWN_PRODUCTS})`,
      `delete from inventory_productcategory where product_id in (${OWN_PRODUCTS}) or category_id in (${OWN_CATEGORIES})`,
      "delete from inventory_product where sku like 'E2E-MOD-%'",
      "delete from inventory_category where name like 'E2E Mod %'",
    ].join('; '),
  );
}

interface Group {
  id: string;
  name: string;
}

let productId: string;
let categoryId: string;

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const owner = await hostPage(browser, A, { next: '/modifier/groups' });
  // The real Inventory: a product sold at 10 % (restaurant food) and a category of its own.
  const product = await api<{ id: string }>(owner.context, A, 'POST', '/inventory/products', {
    name: PRODUCT,
    sku: SKU,
    price: 800,
    tax_category_key: 'restaurant.food',
  });
  expect(product.status).toBe(201);
  productId = product.data.id;
  const category = await api<{ id: string }>(owner.context, A, 'POST', '/inventory/categories', { name: CATEGORY });
  expect(category.status).toBe(201);
  categoryId = category.data.id;
  await owner.context.close();
});

test.afterAll(cleanUp);

const tableReady = (page: Page) =>
  shown(page).locator('[data-testid=modifier-groups-row], [data-testid=modifier-groups-empty]').first().waitFor({ state: 'visible' });
const groupRow = (page: Page, id: string): Locator => shown(page).locator(`[data-testid=modifier-groups-row][data-id="${id}"]`);
const dialog = (page: Page, testid: string): Locator => page.locator(`ion-modal[data-testid=${testid}]`);
const sheet = (page: Page): Locator => dialog(page, 'modifier-sheet');
/** The rows of the sheet's table of options (`modifier-sheet-options`). */
const sheetRows = (page: Page, table: string): Locator => sheet(page).locator(`[data-testid=${table}-row]`);

/** The row of the sheet's `table` that holds `name` shows `text`, in the row or, opened with its arrow, under it. */
async function sheetRowShows(page: Page, table: string, name: string, text: string | RegExp): Promise<void> {
  const row = sheetRows(page, table).filter({ hasText: name }).first();
  await expectInOpenedRow(page, row, (opened) => expect(opened.filter({ hasText: text }).first()).toBeVisible(ONE_LOOK));
}

/** Runs `action` on the row of the sheet's `table` that holds `name`: its button, or the entry inside «⋮». */
async function onSheetRow(page: Page, table: string, name: string, action: string): Promise<void> {
  const id = await sheetRows(page, table).filter({ hasText: name }).first().getAttribute('data-id');
  await rowAction(page, table, id ?? '', action, sheet(page));
}

/** Types into an Ionic field of `scope`. */
async function fill(scope: Locator, testid: string, value: string): Promise<void> {
  const input = scope.locator(`[data-testid=${testid}] input`).first();
  await input.fill(value);
  await input.blur();
}

/** Picks the option `id` of a Combo after typing `text` in it (a click first opens its list, as the
 *  other specs do: typing alone into a dialog that is still presenting may leave the list unshown). */
async function pickCombo(page: Page, scope: Locator, testid: string, text: string, id: string): Promise<void> {
  const input = scope.locator(`[data-testid=${testid}] input`).first();
  await input.click();
  await input.fill(text);
  await page.locator(`[data-testid="${testid}-option-${id}"]`).click();
}

/** Marks or unmarks `text` in a multiple select of the group form: its popover of checkboxes stays open until closed. */
async function markInSelect(page: Page, select: Locator, text: string): Promise<void> {
  await select.click();
  const popover = page.locator('ion-popover:visible').last();
  await popover.locator('ion-checkbox').filter({ hasText: text }).first().click();
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();
}

/** What a select of the group form says it has marked, as the person reads it (its options are children, marked or not). */
const markedIn = (select: Locator): Locator => select.locator('.select-text');

/** A group made through the API, with its options (setup, never the check). */
async function makeGroup(context: BrowserContext, fields: Record<string, unknown>, options: Record<string, unknown>[] = []): Promise<Group> {
  const made = await api<Group>(context, A, 'POST', '/modifier/groups', fields);
  expect(made.status, `group ${JSON.stringify(fields)}`).toBe(201);
  for (const option of options) {
    const res = await api(context, A, 'POST', '/modifier/options', { group_id: made.data.id, price_delta: 0, ...option });
    expect(res.status, `option ${JSON.stringify(option)}`).toBe(201);
  }
  return made.data;
}

async function groupByName(context: BrowserContext, name: string): Promise<Group> {
  const res = await api<Group>(context, A, 'GET', `/modifier/groups/detail?group=${encodeURIComponent(name)}`);
  expect(res.status, `group ${name}`).toBe(200);
  return res.data;
}

/** The screen in the three viewports, once `ready` says it painted; never a horizontal scroll. */
async function shoot(page: Page, key: string, ready: () => Promise<void> = async () => {}): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    // The page laid out at its new size, then nothing moving: Ionic's sheets and notices animate in their shadow roots.
    await painted(page);
    await untilStill(page);
    await expect
      .poll(() => horizontalOverflow(page), { message: `no horizontal scroll at ${size.label}` })
      .toBeLessThanOrEqual(0);
    await capture(page, `APP-MODIFIER-${key}-${size.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function openGroups(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/modifier/groups');
  await tableReady(page);
  await shown(page).locator('[data-testid=modifier-groups-search] input').fill(STAMP);
}

/** The groups found, then the sheet of `group`, opened from its row. */
async function openSheet(page: Page, group: Group): Promise<void> {
  await openGroups(page);
  await groupRow(page, group.id).locator(':scope > th').click();
  await expect(sheet(page)).toBeVisible();
}

test('MODIFIER-F01: the groups are found by name and say their rule, their options and where they apply', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const doneness = await makeGroup(context, { name: named('Doneness'), kitchen_name: 'POINT', min_choices: 1, max_choices: 1, sort_order: 1 }, [
    { name: 'Rare' },
    { name: 'Well done' },
  ]);
  const sauces = await makeGroup(context, { name: named('Sauces'), max_choices: 3, allow_repeat: true, sort_order: 2 }, [{ name: 'Mayo' }]);
  expect((await api(context, A, 'POST', '/modifier/links/attach', { group_id: doneness.id, product_id: productId })).status).toBe(201);
  expect((await api(context, A, 'POST', '/modifier/links/attach', { group_id: doneness.id, category_id: categoryId })).status).toBe(201);

  await openGroups(page);
  const rows = shown(page).locator('[data-testid=modifier-groups-row]');
  await expect(rows).toHaveCount(2);
  // By their order: Doneness first; the kitchen column says its kitchen name, or the name when it has none.
  await expect(rows.nth(0)).toHaveAttribute('data-id', doneness.id);
  await expect(groupRow(page, doneness.id)).toContainText('POINT');
  await expect(groupRow(page, doneness.id)).toContainText('Required (min. 1) · max. 1');
  await expect(groupRow(page, sauces.id)).toContainText('Optional · max. 3 · repeats');
  // How many options each one has and on how many products and categories it is asked.
  const cells = (id: string) => groupRow(page, id).locator(':scope > th, :scope > td');
  await expect(cells(doneness.id).nth(3)).toHaveText('2');
  await expect(cells(doneness.id).nth(4)).toHaveText('2');
  await expect(cells(sauces.id).nth(4)).toHaveText('0');
  await shoot(page, 'MODIFIER-F01', () => expect(groupRow(page, sauces.id)).toBeVisible());

  // A search that finds nothing says so, never «No modifier groups yet.».
  await shown(page).locator('[data-testid=modifier-groups-search] input').fill(`${STAMP}-none`);
  await expect(shown(page).locator('[data-testid=modifier-groups-empty]')).toContainText('No results');
});

test('MODIFIER-F01: the employee does not open the groups («No access»), and the API refuses its writes', async ({ browser }) => {
  // Made by the owner, through the API (setup, never the check).
  const owner = await hostPage(browser, A, { next: '/modifier/groups' });
  const made = await makeGroup(owner.context, { name: named('Cooking'), min_choices: 1, max_choices: 1 }, [{ name: 'Rare' }]);
  const employee = await hostPage(browser, A, { next: '/modifier/groups', credentials: EMPLOYEE });
  const { page } = employee;
  try {
    // Positive control: the owner opens the groups, with what the employee must not have.
    await tableReady(owner.page);
    await expect(shown(owner.page).locator('[data-testid=modifier-groups-add]')).toBeVisible();

    // The groups set the till up: not in an employee's menu, and by their address «No access» (BASE-F118).
    await expect(testid(page, 'no-access')).toBeVisible();
    await expect(groupRow(page, made.id)).toHaveCount(0);
    await expect(shown(page).locator('[data-testid=modifier-groups-add]')).toHaveCount(0);
    // The API refuses the write too.
    const refused = await api<{ error: { code: string } }>(employee.context, A, 'POST', '/modifier/groups', { name: named('Nope') });
    expect([refused.status, refused.data.error.code]).toEqual([403, 'permission_denied']);
  } finally {
    await employee.context.close();
    await owner.context.close();
  }
});

test('MODIFIER-F02: «New group» creates it with its rule; a taken name is refused under Name', async ({ page, context }) => {
  await openGroups(page);
  await shown(page).locator('[data-testid=modifier-groups-add]').click();
  const form = dialog(page, 'modifier-group-form');
  await expect(form).toBeVisible();
  await fill(form, 'modifier-group-form-name', named('Sauces new'));
  await fill(form, 'modifier-group-form-kitchen_name', 'SAUCE');
  await fill(form, 'modifier-group-form-min_choices', '1');
  await fill(form, 'modifier-group-form-max_choices', '2');
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form).toBeHidden();
  const group = await groupByName(context, named('Sauces new'));
  // It arrives live, with its rule.
  await expect(groupRow(page, group.id)).toContainText('Required (min. 1) · max. 2');
  await expect(groupRow(page, group.id)).toContainText('SAUCE');

  // A taken name (whatever the case) is refused under Name; what was typed stays.
  await shown(page).locator('[data-testid=modifier-groups-add]').click();
  await expect(form).toBeVisible();
  await fill(form, 'modifier-group-form-name', named('Sauces new').toLowerCase());
  await fill(form, 'modifier-group-form-max_choices', '4');
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form.locator('[data-testid=modifier-group-form-name]')).toHaveClass(/ion-invalid/);
  await expect(form).toContainText('There is already a group with that name.');
  await expect(form.locator('[data-testid=modifier-group-form-max_choices] input')).toHaveValue('4');
  await shoot(page, 'MODIFIER-F02', () => expect(form).toContainText('There is already a group with that name.'));
  // «Cancel» asks before losing the refused group (BASE-F05): the person discards it.
  await discardChanges(page, () => form.locator('[data-testid=modifier-group-form-cancel]').click());
  await expect(form).toBeHidden();
});

test('MODIFIER-F03: Edit changes only what is touched, a maximum below the defaults is refused, Delete says what goes', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await makeGroup(context, { name: named('Extras'), kitchen_name: 'EXTRA', max_choices: 3 }, [
    { name: 'Cheese', is_default: true },
    { name: 'Bacon', is_default: true },
  ]);
  expect((await api(context, A, 'POST', '/modifier/links/attach', { group_id: group.id, product_id: productId })).status).toBe(201);
  await openGroups(page);
  await expect(groupRow(page, group.id)).toContainText('Optional · max. 3');

  await rowAction(page, 'modifier-groups', group.id, 'edit');
  const form = dialog(page, 'modifier-group-form');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=modifier-group-form-name] input')).toHaveValue(named('Extras'));
  // Two options come chosen by default: a maximum of one cannot hold them.
  await fill(form, 'modifier-group-form-max_choices', '1');
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form.locator('[data-testid=modifier-group-form-max_choices]')).toHaveClass(/ion-invalid/);
  await expect(form).toContainText('This group has more options chosen by default than its maximum.');
  await shoot(page, 'MODIFIER-F03', () => expect(form).toContainText('more options chosen by default'));
  await fill(form, 'modifier-group-form-max_choices', '2');
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form).toBeHidden();
  await expect(groupRow(page, group.id)).toContainText('Optional · max. 2');
  // What was not touched stays: its kitchen name.
  await expect(groupRow(page, group.id)).toContainText('EXTRA');

  // Deleting it, after a confirmation that says its options and where it applies go with it.
  await rowAction(page, 'modifier-groups', group.id, 'delete');
  const confirm = dialog(page, 'modifier-groups-delete');
  await expect(confirm).toContainText('2 options will be deleted with it.');
  await expect(confirm).toContainText('It will stop applying to 1 product or category.');
  await shoot(page, 'MODIFIER-F03-delete', () => expect(confirm).toBeVisible());
  await confirm.locator('[data-testid=modifier-groups-delete-submit]').click();
  await expect(confirm).toBeHidden();
  await expect(groupRow(page, group.id)).toHaveCount(0);
  expect((await api(context, A, 'GET', `/modifier/groups/detail?id=${group.id}`)).status).toBe(404);
});

test('MODIFIER-F04: the sheet adds, edits and deletes the options with their supplement and their own tax', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await makeGroup(context, { name: named('Toppings'), max_choices: 2 });
  await openSheet(page, group);
  await expect(sheet(page).locator('[data-testid=modifier-sheet-title]')).toContainText(named('Toppings'));
  await expect(sheet(page).locator('[data-testid=modifier-sheet-options-empty]')).toBeVisible();
  const optionForm = dialog(page, 'modifier-option-form');
  const optionRows = sheetRows(page, 'modifier-sheet-options');

  // A supplement, chosen by default.
  await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
  await expect(optionForm).toBeVisible();
  await fill(optionForm, 'modifier-option-form-name', 'Mayo');
  await fill(optionForm, 'modifier-option-form-kitchen_name', '+MAYO');
  await fill(optionForm, 'modifier-option-form-price_delta', '0.30');
  await optionForm.locator('[data-testid=modifier-option-form-is_default]').click();
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  // A discount: the phone's decimal keypad has no minus, the ± key gives it.
  await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
  await expect(optionForm).toBeVisible();
  await fill(optionForm, 'modifier-option-form-name', 'No sauce');
  await fill(optionForm, 'modifier-option-form-price_delta', '0.50');
  await optionForm.locator('[data-testid=modifier-option-form-price_delta-sign]').click();
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  // A soft drink at 21 %: its own tax category.
  await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
  await expect(optionForm).toBeVisible();
  await fill(optionForm, 'modifier-option-form-name', 'Soda');
  await fill(optionForm, 'modifier-option-form-price_delta', '2.50');
  await pickCombo(page, optionForm, 'modifier-option-form-tax_category_key', 'generic', 'product.generic');
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  await expect(optionRows).toHaveCount(3);
  await sheetRowShows(page, 'modifier-sheet-options', 'Mayo', /\+€?0[.,]30/);
  await sheetRowShows(page, 'modifier-sheet-options', 'Mayo', 'By default');
  // With its sign, as `lib/format.ts` paints a discount («-€0.50»).
  await sheetRowShows(page, 'modifier-sheet-options', 'No sauce', /-€?0[.,]50/);
  const prices = await api<{ rows: { name: string; price_delta: number; tax_category_name: string | null }[] }>(
    context,
    A,
    'GET',
    `/modifier/options?group_id=${group.id}`,
  );
  await sheetRowShows(page, 'modifier-sheet-options', 'Soda', prices.data.rows.find((row) => row.name === 'Soda')?.tax_category_name ?? 'no tax');
  expect(prices.data.rows.map((row) => [row.name, row.price_delta]).sort()).toEqual([
    ['Mayo', 30],
    ['No sauce', -50],
    ['Soda', 250],
  ]);

  // Editing keeps what is not touched: only the supplement of the mayo changes.
  await onSheetRow(page, 'modifier-sheet-options', 'Mayo', 'edit');
  await expect(optionForm).toBeVisible();
  await expect(optionForm.locator('[data-testid=modifier-option-form-kitchen_name] input')).toHaveValue('+MAYO');
  await fill(optionForm, 'modifier-option-form-price_delta', '0.40');
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  await sheetRowShows(page, 'modifier-sheet-options', 'Mayo', /\+€?0[.,]40/);
  await sheetRowShows(page, 'modifier-sheet-options', 'Mayo', 'By default');
  await shoot(page, 'MODIFIER-F04', () => expect(optionRows).toHaveCount(3));

  // Deleting one, after its confirmation.
  await onSheetRow(page, 'modifier-sheet-options', 'Soda', 'delete');
  await page.locator('[data-testid=modifier-sheet-option-delete-submit]').click();
  await expect(optionRows).toHaveCount(2);
  await expect(optionRows.filter({ hasText: 'Soda' })).toHaveCount(0);
});

test('MODIFIER-F11: an option is saved with the allergens it adds, and the sheet says them under its name', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await makeGroup(context, { name: named('Extras') }, [{ name: 'No onion' }]);
  await openSheet(page, group);
  const optionForm = dialog(page, 'modifier-option-form');
  const allergens = optionForm.locator('[data-testid=modifier-option-form-allergens]');
  const cheeseRow = sheetRows(page, 'modifier-sheet-options').filter({ hasText: 'Cheese' });
  const onionRow = sheetRows(page, 'modifier-sheet-options').filter({ hasText: 'No onion' });

  // «+Cheese» adds milk: none comes marked, one tap marks it.
  await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
  await expect(optionForm).toBeVisible();
  await fill(optionForm, 'modifier-option-form-name', 'Cheese');
  await expect(allergens.locator('ion-checkbox.checkbox-checked')).toHaveCount(0);
  await allergens.locator('[data-testid=modifier-option-form-allergens-milk] ion-checkbox').click();
  await shoot(page, 'MODIFIER-F11-form', () => expect(allergens).toBeVisible());
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  await expect(cheeseRow.locator('[data-testid^=modifier-sheet-options-allergens-]')).toHaveText('Allergens: Milk');
  await expect(onionRow.locator('[data-testid^=modifier-sheet-options-allergens-]')).toHaveCount(0);

  // Editing opens with milk marked; gluten joins it, said in the list's order.
  await onSheetRow(page, 'modifier-sheet-options', 'Cheese', 'edit');
  await expect(optionForm).toBeVisible();
  await expect(allergens.locator('[data-testid=modifier-option-form-allergens-milk] ion-checkbox')).toHaveJSProperty('checked', true);
  await allergens.locator('[data-testid=modifier-option-form-allergens-gluten] ion-checkbox').click();
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  await expect(cheeseRow.locator('[data-testid^=modifier-sheet-options-allergens-]')).toHaveText('Allergens: Gluten, Milk');
  const saved = await api<{ rows: { name: string; allergens: string[] }[] }>(context, A, 'GET', `/modifier/options?group_id=${group.id}`);
  expect(saved.data.rows.map((row) => [row.name, row.allergens]).sort()).toEqual([
    ['Cheese', ['gluten', 'milk']],
    ['No onion', []],
  ]);
  await shoot(page, 'MODIFIER-F11', () => expect(cheeseRow).toContainText('Allergens: Gluten, Milk'));
});

test('MODIFIER-F04: an option added with its supplement left empty is free, sent as 0', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await makeGroup(context, { name: named('Seasoning') });
  await openSheet(page, group);
  const optionForm = dialog(page, 'modifier-option-form');
  await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
  await expect(optionForm).toBeVisible();
  await fill(optionForm, 'modifier-option-form-name', 'No salt');
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  await sheetRowShows(page, 'modifier-sheet-options', 'No salt', 'Free');
  const made = await api<{ rows: { name: string; price_delta: number }[] }>(context, A, 'GET', `/modifier/options?group_id=${group.id}`);
  expect(made.data.rows.map((row) => [row.name, row.price_delta])).toEqual([['No salt', 0]]);
});

test('MODIFIER-F04: one default too many is refused under «Chosen by default», and switching it off takes the refusal away', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await makeGroup(context, { name: named('Dips'), max_choices: 2 }, [
    { name: 'Ketchup', is_default: true },
    { name: 'Mayo', is_default: true },
  ]);
  await openSheet(page, group);
  const optionForm = dialog(page, 'modifier-option-form');
  const isDefault = optionForm.locator('[data-testid=modifier-option-form-is_default]');
  const refused = optionForm.locator('[data-testid=modifier-option-form-is_default-error]');

  await sheet(page).locator('[data-testid=modifier-sheet-options-add]').click();
  await expect(optionForm).toBeVisible();
  await fill(optionForm, 'modifier-option-form-name', 'Mustard');
  await isDefault.click();
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(refused).toHaveText('This group has more options chosen by default than its maximum.');
  await shoot(page, 'MODIFIER-F04-too-many-defaults', () => expect(refused).toBeVisible());

  // Switched off, the refusal goes at once, before saving again.
  await isDefault.click();
  await expect(refused).toHaveCount(0);
  await shoot(page, 'MODIFIER-F04-default-switched-off', () => expect(refused).toHaveCount(0));
  await optionForm.locator('[data-testid=modifier-option-form-submit]').click();
  await expect(optionForm).toBeHidden();
  const options = await api<{ rows: { name: string; is_default: boolean }[] }>(context, A, 'GET', `/modifier/options?group_id=${group.id}`);
  expect(options.data.rows.map((row) => [row.name, row.is_default]).sort()).toEqual([
    ['Ketchup', true],
    ['Mayo', true],
    ['Mustard', false],
  ]);
});

test('MODIFIER-F05: the group form applies the group to a product and to a category, and stops applying it', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const group = await makeGroup(context, { name: named('Sides') }, [{ name: 'Fries' }]);
  await openGroups(page);
  const form = dialog(page, 'modifier-group-form');
  const categories = form.locator('[data-testid=modifier-group-form-categories]');
  const products = form.locator('[data-testid=modifier-group-form-products]');
  const linked = async () =>
    (await api<{ rows: { product_name: string | null; category_name: string | null }[] }>(context, A, 'GET', `/modifier/links?group_id=${group.id}`))
      .data.rows.map((row) => row.product_name ?? row.category_name).sort();

  // In «Applies to», the product and the category are marked; saving applies the group to both.
  await rowAction(page, 'modifier-groups', group.id, 'edit');
  await expect(form).toBeVisible();
  await expect(form.locator('[data-testid=modifier-group-form-applies]')).toHaveAttribute('aria-busy', 'false');
  await markInSelect(page, products, PRODUCT);
  await markInSelect(page, categories, CATEGORY);
  await expect(markedIn(products)).toHaveText(`${PRODUCT} (${SKU})`);
  await expect(markedIn(categories)).toHaveText(CATEGORY);
  await shoot(page, 'MODIFIER-F05', () => expect(markedIn(products)).toHaveText(`${PRODUCT} (${SKU})`));
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form).toBeHidden();
  expect(await linked()).toEqual([CATEGORY, PRODUCT].sort());

  // Opened again, both come marked; a change asks before «Cancel» loses it (BASE-F05).
  await rowAction(page, 'modifier-groups', group.id, 'edit');
  await expect(markedIn(products)).toHaveText(`${PRODUCT} (${SKU})`);
  await expect(markedIn(categories)).toHaveText(CATEGORY);
  await markInSelect(page, products, PRODUCT);
  await expect(markedIn(products)).toHaveText('');
  await discardChanges(page, () => form.locator('[data-testid=modifier-group-form-cancel]').click());
  await expect(form).toBeHidden();
  expect(await linked()).toEqual([CATEGORY, PRODUCT].sort());

  // Unmarked, it stops applying to the product: the category stays.
  await rowAction(page, 'modifier-groups', group.id, 'edit');
  await expect(markedIn(products)).toHaveText(`${PRODUCT} (${SKU})`);
  await markInSelect(page, products, PRODUCT);
  await form.locator('[data-testid=modifier-group-form-submit]').click();
  await expect(form).toBeHidden();
  expect(await linked()).toEqual([CATEGORY]);
  const asked = await api<{ groups: { name: string }[] }>(context, A, 'GET', `/modifier/groups/for_target?product=${SKU}`);
  expect(asked.data.groups.map((g) => g.name)).not.toContain(named('Sides'));
});
