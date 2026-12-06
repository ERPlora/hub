// flow: COMBO-F16 COMBO-F17
// Publishing a menu online and its public page, in a hidden Chrome against the real Menus, Inventory and Taxes apps:
//   - in the menu's builder, «Publicar en internet» saves on the spot and says the address of the menus' page under it;
//   - a customer without a session opens that address in Spanish: the menu with its closed price, its courses, the
//     supplement and the allergens of each dish, captured at 390, 834 and 1440 with no sideways scroll;
//   - switched off again, the address is a page that does not exist.
// What this file creates is deleted after it.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { createProduct, stamp } from './inventory-helpers';
import { login } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';

test.describe.configure({ mode: 'serial' });

const RUN = stamp();
const SKU = `E2E-CPB-${RUN}`;
const NAME = `E2E Menú público ${RUN}`;
const PAGE = '/p/a/menu';
let menuId = '';

async function owner(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await login(page, A, '/combo/menus');
  return page;
}

async function created<T>(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path}: ${JSON.stringify(res.data)}`).toBe(201);
  return res.data;
}

async function addCourse(context: BrowserContext, name: string, dishes: { product: string; delta?: number }[]): Promise<void> {
  const course = await created<{ id: string }>(context, '/combo/groups', { combo_id: menuId, name });
  for (const dish of dishes) {
    await created(context, '/combo/options', { group_id: course.id, product_id: dish.product, price_delta: dish.delta ?? 0 });
  }
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await owner(context);
  const lentils = await createProduct(context, { name: `Lentejas ${RUN}`, sku: `${SKU}-1`, price: 700, allergens: ['gluten'] });
  const hake = await createProduct(context, { name: `Merluza ${RUN}`, sku: `${SKU}-2`, price: 1400, allergens: ['fish'] });
  const menu = await created<{ id: string }>(context, '/combo/combos', { name: NAME, price: 1350, tax_category_key: 'product.generic' });
  menuId = menu.id;
  await addCourse(context, 'Primeros', [{ product: lentils.id }]);
  await addCourse(context, 'Segundos', [{ product: hake.id, delta: 200 }]);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  await owner(context);
  if (menuId) await api(context, A, 'POST', '/combo/combos/delete', { id: menuId });
  await context.close();
  psql(`delete from inventory_stockmovement where product_id in (select id from inventory_product where sku like '${SKU}-%')`);
  psql(`delete from inventory_product where sku like '${SKU}-%'`);
});

async function switchTo(page: Page, on: boolean): Promise<void> {
  const toggle = shown(page).getByTestId('combo-publish-toggle');
  await expect(toggle).toBeEnabled();
  const saved = page.waitForResponse((response) => response.url().endsWith('/api/combo/combos/set_published'));
  await toggle.click();
  expect((await saved).status()).toBe(200);
  await expect(toggle).toHaveJSProperty('checked', on);
}

async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    await expect.poll(() => horizontalOverflow(page), { message: `${name} ${size.label}: no sideways scroll` }).toBeLessThanOrEqual(0);
    await capture(page, `combo-public-${name}-${size.label}`);
  }
}

test('COMBO-F16: the owner publishes the menu from its builder and reads the page’s address', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  const page = await owner(context);
  await page.goto(`/combo/menus/${menuId}`);
  await expect(shown(page).getByTestId('combo-builder-name')).toHaveText(NAME);
  await expect(shown(page).getByTestId('combo-publish-url')).toHaveCount(0);
  await switchTo(page, true);
  const link = shown(page).getByTestId('combo-publish-url');
  await expect(link).toHaveText(`${A}${PAGE}`);
  await expect(link).toHaveAttribute('target', '_blank');
  await atEachSize(page, 'builder', () => expect(shown(page).getByTestId('combo-publish-url')).toBeVisible());
  await context.close();
});

test('COMBO-F17: a customer without a session sees the published menu, its courses, supplement and allergens', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'es-ES' });
  const page = await context.newPage();
  await page.goto(`${A}${PAGE}`);
  await expect(page.getByTestId('combo-door-title')).toHaveText('Nuestros menús');
  const card = page.getByTestId(`combo-door-menu-${menuId}`);
  await expect(card.getByTestId(`combo-door-menu-${menuId}-name`)).toHaveText(NAME);
  await expect(card.getByTestId(`combo-door-menu-${menuId}-price`)).toHaveText(/13,50\s€/);
  await expect(card.locator('.combo-door-menu__course-name')).toHaveText(['Primeros', 'Segundos']);
  await expect(card).toContainText(`Lentejas ${RUN}`);
  await expect(card).toContainText('Alérgenos: Gluten');
  await expect(card).toContainText(/\+2,00\s€/);
  await expect(card).toContainText('Alérgenos: Pescado');
  await expect(card).not.toContainText('product.generic');
  await atEachSize(page, 'page', () => expect(card).toBeVisible());
  await context.close();
});

test('COMBO-F16: switched off, the address is a page that does not exist', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  const page = await owner(context);
  await page.goto(`/combo/menus/${menuId}`);
  await switchTo(page, false);
  await expect(shown(page).getByTestId('combo-publish-url')).toHaveCount(0);
  await context.close();

  const visitor = await browser.newContext({ locale: 'es-ES' });
  const customer = await visitor.newPage();
  await customer.goto(`${A}${PAGE}`);
  await expect(customer.getByTestId('combo-door-not-found')).toContainText('Esta página no existe');
  await atEachSize(customer, 'not-found', () => expect(customer.getByTestId('combo-door-not-found')).toBeVisible());
  await visitor.close();
});
