// flow: COMBO-F16 COMBO-F17 COMBO-F18
// Publishing a menu online and its public page, in a hidden Chrome against the real Menus, Inventory and Taxes apps:
//   - in the menu's builder, «Publicar en internet» saves on the spot and says the address of the menus' page under it;
//   - «Compartir y QR» beside it copies that address and downloads its QR, which opens it;
//   - a customer without a session opens that address in Spanish: the menu with its closed price, its courses, the
//     photo, supplement and the allergens of each dish, captured at 375, 820 and 1440 with no sideways scroll;
//   - switched off again, the address is a page that does not exist.
// What this file creates is deleted after it.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { createProduct, stamp } from './inventory-helpers';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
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
  await saveSessionForTheSweep(context);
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
  const photo = await api(context, A, 'POST', '/combo/combos/image', { id: menuId, image: 'catalog:hospitality/desayuno_continental' });
  expect(photo.status, JSON.stringify(photo.data)).toBe(200);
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
  const path = on ? '/api/combo/combos/publish' : '/api/combo/combos/unpublish';
  const saved = page.waitForResponse((response) => response.url().endsWith(path));
  await toggle.click();
  expect((await saved).status()).toBe(200);
  await expect(toggle).toHaveJSProperty('checked', on);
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
  await capturedAtEachSize(page, 'combo-public-builder', 'combo-publish-url');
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
  await expect(card.locator('img')).toHaveAttribute('src', '/p/catalog/hospitality/desayuno_continental.webp');
  await expect(card).toContainText(`Lentejas ${RUN}`);
  await expect(card).toContainText('Alérgenos: Gluten');
  await expect(card).toContainText(/\+2,00\s€/);
  await expect(card).toContainText('Alérgenos: Pescado');
  await expect(card).not.toContainText('product.generic');
  await capturedAtEachSize(page, 'combo-public-page', `combo-door-menu-${menuId}`);
  await context.close();
});

test('COMBO-F18: «Compartir y QR» copies the page’s address and downloads its QR', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, locale: 'es-ES' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  const page = await owner(context);
  await page.goto(`/combo/menus/${menuId}`);
  const share = shown(page).getByTestId('combo-share');
  await expect(share).toHaveAttribute('title', 'Share and QR');
  await share.click();
  await expect(page.getByTestId('combo-share-url')).toHaveText(`${A}${PAGE}`);
  const qr = page.getByTestId('combo-share-qr');
  await expect.poll(() => qr.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  await page.getByTestId('combo-share-copy').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${A}${PAGE}`);
  for (const format of ['png', 'svg']) {
    const download = page.waitForEvent('download');
    await page.getByTestId(`combo-share-${format}`).click();
    expect((await download).suggestedFilename()).toBe(`menu-qr-a.${format}`);
  }
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await qr.scrollIntoViewIfNeeded();
    await capturedFitting(page, `combo-share-${size.width}x${size.height}`, `${size.width}x${size.height}`);
  }
  await page.getByTestId('share-dialog-close').click();
  await expect(page.getByTestId('combo-share-url')).toHaveCount(0);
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
  await capturedAtEachSize(customer, 'combo-public-not-found', 'combo-door-not-found');
  await visitor.close();
});
