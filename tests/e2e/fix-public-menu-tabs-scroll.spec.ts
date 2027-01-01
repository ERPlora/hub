// flow: COMBO-F17
// The menus' page with seven menus published, as a customer without a session sees it in Spanish on a phone of 375 and
// of 412, a tablet and a desk, in a hidden Chrome against the real Menus and Inventory apps. The row of tabs is wider
// than the screen at every size, and:
//   - it starts at the first tab, the one open, whole on view;
//   - each tab can be slid into view whole, the first ones too (Ionic centred the row, and what spilled past its start
//     could not be reached);
//   - a link to the last menu opens with its tab on view, without sliding;
//   - no label of a tab is cut, measured as a tablet draws it, and the page does not scroll sideways.
// What this file creates is deleted after it, also when a test fails.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { call } from './combo-menus-helpers';
import { api } from './hub-api';
import { createProduct, stamp } from './inventory-helpers';
import { login } from './login';
import { psql } from './psql';
import { capturedFitting } from './screen';
import { A } from './stack';
import { measureInOneFont } from './one-font';
import { cutTexts } from './text-cut';
import { forgetWebsiteAnswer } from './website-helpers';

test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const SKU = `E2E-CPT-${RUN}`;
const PAGE = '/p/a/menu';
const TABS = 'combo-door-tabs';
const SIZES = [
  { width: 375, height: 667 },
  { width: 412, height: 915 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;
const NAMES = Array.from({ length: 7 }, (_, i) => `E2E Menú del día ${i + 1} ${RUN}`);
const ids: string[] = [];

/** Where a tab is: whole inside its row's box, and whole inside the screen. */
interface Place {
  inRow: boolean;
  onScreen: boolean;
}

const WHOLE: Place = { inRow: true, onScreen: true };

async function owner(context: BrowserContext): Promise<void> {
  const page = await context.newPage();
  await login(page, A, '/combo/menus');
  await page.close();
}

async function publishedMenu(context: BrowserContext, name: string, dish: string): Promise<string> {
  const menu = (await call<{ id: string }>(context, 'POST', '/combo/combos', { name, price: 1350, tax_category_key: 'product.generic' }, 201)).id;
  const course = (await call<{ id: string }>(context, 'POST', '/combo/groups', { combo_id: menu, name: 'Primeros' }, 201)).id;
  await call(context, 'POST', '/combo/options', { group_id: course, product_id: dish }, 201);
  await call(context, 'POST', '/combo/combos/publish', { id: menu });
  return menu;
}

async function customer(context: BrowserContext, path = PAGE): Promise<Page> {
  const page = await context.newPage();
  expect((await page.goto(`${A}${path}`))?.status()).toBe(200);
  await expect(page.getByTestId(TABS).locator('ion-segment-button')).toHaveText(NAMES);
  return page;
}

const tab = (page: Page, index: number): Locator => page.getByTestId(`${TABS}-${ids[index]}`);

/** Where the tab is with the row as it is now. */
function placeOf(button: Locator): Promise<Place> {
  return button.evaluate((el) => {
    const row = el.closest('ion-segment') as HTMLElement;
    const b = el.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    return { inRow: b.left >= r.left - 1 && b.right <= r.right + 1, onScreen: b.left >= -1 && b.right <= window.innerWidth + 1 };
  });
}

/** Slides the row by its own scroll, as a finger does, until the tab sits in its middle, and says where it is then. */
async function slidTo(button: Locator): Promise<Place> {
  await button.evaluate((el) => {
    const row = el.closest('ion-segment') as HTMLElement;
    const b = el.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    row.scrollTo({ left: row.scrollLeft + b.left - r.left - (r.width - b.width) / 2, behavior: 'instant' });
  });
  return placeOf(button);
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  try {
    await owner(context);
    const dish = await createProduct(context, { name: `E2E Lentejas ${RUN}`, sku: `${SKU}-1`, price: 700 });
    for (const name of NAMES) ids.push(await publishedMenu(context, name, dish.id));
  } finally {
    await context.close();
  }
  // A page an earlier spec opened kept the menus it had for a minute.
  forgetWebsiteAnswer('menu');
});

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  try {
    await owner(context);
    for (const id of ids) await api(context, A, 'POST', '/combo/combos/delete', { id });
  } finally {
    await context.close();
    psql(`delete from inventory_stockmovement where product_id in (select id from inventory_product where sku like '${SKU}-%')`);
    psql(`delete from inventory_product where sku like '${SKU}-%'`);
  }
});

for (const size of SIZES) {
  const at = `${size.width}x${size.height}`;

  test(`COMBO-F17 at ${at}: the row of tabs starts at the first, slides whole and opens with the menu chosen on view`, async ({ browser }) => {
    const context = await browser.newContext({ locale: 'es-ES', viewport: size });
    await measureInOneFont(context);
    const page = await customer(context);
    const row = page.getByTestId(TABS);
    expect(await row.evaluate((el) => el.scrollWidth > el.clientWidth), `the row is wider than its box at ${at}`).toBe(true);

    await expect(page.getByTestId(`combo-door-menu-${ids[0]}`)).toBeVisible();
    await expect.poll(() => placeOf(tab(page, 0)), `the first tab, the one open, on view at ${at}`).toEqual(WHOLE);
    expect(await cutTexts(page, '', `[data-testid=${TABS}]`), `labels of the tabs at ${at}`).toEqual([]);
    await capturedFitting(page, `fix-public-menu-tabs-first-${at}`, at);
    for (const [index, name] of NAMES.entries()) {
      expect(await slidTo(tab(page, index)), `«${name}» slid into view at ${at}`).toEqual(WHOLE);
    }

    const last = NAMES.length - 1;
    const linked = await customer(context, `${PAGE}?menu=${ids[last]}`);
    await expect(linked.getByTestId(`combo-door-menu-${ids[last]}`)).toBeVisible();
    await expect.poll(() => placeOf(tab(linked, last)), `the last menu's tab, opened by its link, on view at ${at}`).toEqual(WHOLE);
    await capturedFitting(linked, `fix-public-menu-tabs-last-${at}`, at);
    await context.close();
  });
}
