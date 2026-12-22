// flow: COMBO-F07, SALE-F12, SALE-F42, SALE-F11 — the button of a choosing sheet of the till names what is still
// missing, and on a tablet held sideways that is often below the fold: a main with modifiers opens them under its
// course and pushes «Dessert or coffee» out of view. A tap on the button rings what it names and brings it into view:
// a course of the menu, a group of a dish of the menu, a group of a product sold on its own. Then the same at 1440×900,
// 820×1180 and 375×667. What a run makes — products `E2E-SPV-<run>-…`, groups «E2E SPV <run> …» and the menu
// «e2e View Menu <run>» — goes after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { onTablet } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { post } from './service-helpers';
import { A } from './stack';

const RUN = stamp();
const SKU = `E2E-SPV-${RUN}`;
const GROUP = `E2E SPV ${RUN}`;
const MENU = `e2e View Menu ${RUN}`;
const FOOD = 'restaurant.food';
const SIZES = [
  { label: '1440', width: 1440, height: 900 },
  { label: '820', width: 820, height: 1180 },
  { label: '375', width: 375, height: 667 },
];
/** The courses of the menu, each with six dishes so that each takes two rows of choices. */
const COURSES = ['Starters', 'Mains', 'Dessert or coffee', 'Drink'] as const;
/** The steak's groups: two required, then one optional, each with six options. */
const STEAK_GROUPS = [
  { name: `${GROUP} Doneness`, min_choices: 1, max_choices: 1 },
  { name: `${GROUP} Garnish`, min_choices: 1, max_choices: 1 },
  { name: `${GROUP} Sauces`, min_choices: 0, max_choices: 3 },
];
/** The burger's groups: five optional ones and the required one last. */
const BURGER_GROUPS = [1, 2, 3, 4, 5].map((n) => ({ name: `${GROUP} Extra ${n}`, min_choices: 0, max_choices: 3 }));
// The sheet lists the groups by name: «Size» comes after the five «Extra».
const SIZE = { name: `${GROUP} Size`, min_choices: 1, max_choices: 1 };

let menuId = '';
let steak: Product;
let burger: Product;
/** The products of each course, by course. */
const dishes: Record<string, Product[]> = {};

function cleanRun(): void {
  const combos = "select id from combo_combo where name like 'e2e View Menu %'";
  const groups = "select id from modifier_modifiergroup where name like 'E2E SPV %'";
  psql(
    [
      `delete from combo_choiceoption where group_id in (select id from combo_choicegroup where combo_id in (${combos}))`,
      `delete from combo_choicegroup where combo_id in (${combos})`,
      `delete from combo_combo where id in (${combos})`,
      `delete from modifier_modifierlink where group_id in (${groups})`,
      `delete from modifier_modifieroption where group_id in (${groups})`,
      `delete from modifier_modifiergroup where id in (${groups})`,
    ].join('; '),
  );
}

/** A group of options with six of them, attached to `product`. */
async function groupOn(context: BrowserContext, product: Product, group: { name: string; min_choices: number; max_choices: number }): Promise<void> {
  await post(context, '/modifier/groups', group);
  for (let n = 1; n <= 6; n += 1) await post(context, '/modifier/options', { group: group.name, name: `Option ${n}`, price_delta: 0 });
  await post(context, '/modifier/links/attach', { group: group.name, product_id: product.id });
}

test.beforeAll(async ({ browser }) => {
  cleanRun();
  const { page, close } = await onTablet(browser, '/sale/pos');
  const context = page.context();
  await drawerOff(context);
  menuId = (await post<{ id: string }>(context, '/combo/combos', { name: MENU, kitchen_name: 'MENU', price: 1500, tax_category_key: FOOD })).id;
  for (const [c, course] of COURSES.entries()) {
    await post(context, '/combo/groups', { combo: MENU, name: course });
    dishes[course] = [];
    for (let n = 1; n <= 6; n += 1) {
      const dish = await createProduct(context, { name: `E2E ${course} ${n}`, sku: `${SKU}-${c}${n}`, price: 500, tax_category_key: FOOD });
      await post(context, '/combo/options', { combo: MENU, group: course, product: dish.sku });
      dishes[course].push(dish);
    }
  }
  steak = dishes.Mains[0];
  for (const group of STEAK_GROUPS) await groupOn(context, steak, group);
  burger = await createProduct(context, { name: `E2E Burger ${RUN}`, sku: `${SKU}-BUR`, price: 900, tax_category_key: FOOD });
  for (const group of [...BURGER_GROUPS, SIZE]) await groupOn(context, burger, group);
  await close();
});

test.afterAll(() => {
  cleanRun();
  cleanInventory();
  restoreDrawer();
});

/** The choice of the run's menu that sells `product`, by its name inside the sheet. */
const dishIn = (sheet: Locator, product: Product) => sheet.locator('[data-testid^=pos-menu-dish-]', { hasText: product.name }).first();
const courseIn = (sheet: Locator, name: string) => sheet.locator('[data-testid^=pos-menu-course-]', { has: sheet.page().getByRole('heading', { name, exact: true }) });
const groupIn = (scope: Locator, name: string) => scope.locator('.pos-options__group', { has: scope.page().getByRole('heading', { name, exact: true }) });

async function openMenu(page: Page): Promise<Locator> {
  await shown(page).locator(`[data-testid=pos-menu-${menuId}]`).click();
  const sheet = page.locator('ion-modal[data-testid=pos-menu]');
  await expect(sheet).toBeVisible();
  return sheet;
}

/** The same tap at each of the three sizes: what it names comes into view and is captured there. */
async function atEachSize(page: Page, key: string, add: Locator, named: Locator, scrollAway: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await scrollAway();
    await add.click();
    await expect(named, `in view at ${size.label}`).toBeInViewport({ ratio: 1 });
    await capture(page, `APP-SALE-${key}-${size.label}`);
  }
}

/** The sheet's middle scrolled to its top, as it opens, or to its bottom. */
const scrollBody = (sheet: Locator, to: 'top' | 'bottom') =>
  sheet.locator('.pos-sheet__body').evaluate((body, where) => body.scrollTo({ top: where === 'top' ? 0 : body.scrollHeight }), to);

test('COMBO-F07: «Choose 1 in “Dessert or coffee”» brings that course into view when the steak’s options push it below', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/sale/pos');
  const sheet = await openMenu(page);
  await dishIn(sheet, dishes.Starters[0]).click();
  await dishIn(sheet, steak).click();
  await expect(groupIn(sheet, STEAK_GROUPS[2].name)).toBeVisible();
  const add = sheet.locator('[data-testid=pos-menu-add]');
  await expect(add).toContainText('Choose 1 in “Dessert or coffee”');
  const dessert = courseIn(sheet, 'Dessert or coffee');
  await scrollBody(sheet, 'top');
  await expect(dessert, 'the course starts below the fold on the tablet').not.toBeInViewport();
  await add.click();
  await expect(dessert).toHaveClass(/pos-options__group--missing/);
  await expect(dessert).toBeInViewport({ ratio: 1 });
  await capture(page, 'APP-SALE-COMBO-F07-pending-in-view-1280');
  await atEachSize(page, 'COMBO-F07-pending-in-view', add, dessert, () => scrollBody(sheet, 'top'));
  await close();
});

test('SALE-F42: «Choose 1 in» a group of the steak brings that group into view from the bottom of the menu', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/sale/pos');
  const sheet = await openMenu(page);
  await dishIn(sheet, dishes['Dessert or coffee'][0]).click();
  await dishIn(sheet, dishes.Drink[0]).click();
  await dishIn(sheet, dishes.Starters[0]).click();
  await dishIn(sheet, steak).click();
  const doneness = groupIn(sheet, STEAK_GROUPS[0].name);
  await expect(doneness).toBeVisible();
  const add = sheet.locator('[data-testid=pos-menu-add]');
  await expect(add).toContainText(`Choose 1 in “${STEAK_GROUPS[0].name}”`);
  await scrollBody(sheet, 'bottom');
  await expect(doneness, 'the group sits above the fold once the menu is scrolled down').not.toBeInViewport();
  await add.click();
  await expect(doneness).toHaveClass(/pos-options__group--missing/);
  await expect(doneness).toBeInViewport({ ratio: 1 });
  await capture(page, 'APP-SALE-SALE-F42-pending-in-view-1280');
  await atEachSize(page, 'SALE-F42-pending-in-view', add, doneness, () => scrollBody(sheet, 'bottom'));
  await close();
});

test('SALE-F11: «Choose an option to continue» brings the required group, last of six, into view', async ({ browser }) => {
  const { page, close } = await onTablet(browser, '/sale/pos');
  await shown(page).locator(`[data-testid=pos-product-${burger.id}]`).click();
  const sheet = page.locator('ion-modal[data-testid=pos-options]');
  await expect(sheet).toBeVisible();
  const add = sheet.locator('[data-testid=pos-options-add]');
  await expect(add).toContainText('Choose an option to continue');
  const sizeGroup = groupIn(sheet, SIZE.name);
  await expect(sizeGroup, 'the required group starts below the fold on the tablet').not.toBeInViewport();
  await add.click();
  await expect(sizeGroup).toHaveClass(/pos-options__group--missing/);
  await expect(sizeGroup).toBeInViewport({ ratio: 1 });
  await capture(page, 'APP-SALE-SALE-F11-pending-in-view-1280');
  await atEachSize(page, 'SALE-F11-pending-in-view', add, sizeGroup, () => scrollBody(sheet, 'top'));
  await close();
});
