// The table's menu of Online orders, end to end in a browser: a customer without a session opens the page its table's
// QR carries, on a phone first, and reads the menu with the table and its zone above it, the run's dish under its
// category with its description, allergens and price, and the dish's sheet; once the owner regenerates that table's
// QR, the old address says the QR is no longer active and nothing of the business. The run's dish, category, zone and
// table are deleted after it. From the same phone the customer adds the dish to their order and sends it: it is saved
// as pending for that table at the menu's price; an order whose QR is regenerated before it is sent saves nothing.
// flow: ONLINE_ORDER-F03, ONLINE_ORDER-F04

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { createProduct } from './inventory-helpers';
import { forgetOnlineOrdersOf, letOnlineOrdersGo, newTableCode, ownerWithOnlineOrders } from './online-order-helpers';
import { stamp } from './sale-helpers';

const RUN = stamp();
const ZONE = `e2e Menu ${RUN}`;
const CATEGORY = `e2e Starters ${RUN}`;
const DISH = `e2e Croquettes ${RUN}`;
const SIZES = [
  { label: 'phone', width: 375, height: 667 },
  { label: 'tablet', width: 820, height: 1180 },
  { label: 'desktop', width: 1440, height: 900 },
] as const;

let owner: BrowserContext;
let visitor: BrowserContext;
let page: Page;
const turnedOn: string[] = [];
let zoneId = '';
let tableId = '';
let categoryId = '';
let productId = '';

const regenerate = () => newTableCode(owner, tableId);

test.beforeAll(async ({ browser }) => {
  ({ owner, zoneId } = await ownerWithOnlineOrders(browser, ZONE, turnedOn));
  const table = await api<{ id: string }>(owner, A, 'POST', '/table/tables', { zone_id: zoneId, number: '903' });
  expect(table.status, JSON.stringify(table.data)).toBe(201);
  tableId = table.data.id;
  const category = await api<{ id: string }>(owner, A, 'POST', '/inventory/categories', { name: CATEGORY });
  expect(category.status, JSON.stringify(category.data)).toBe(201);
  categoryId = category.data.id;
  productId = (
    await createProduct(owner, {
      name: DISH,
      sku: `E2E-MENU-${RUN}`,
      price: 750,
      description: 'Six, of ham',
      allergens: ['gluten', 'milk'],
      category_ids: [categoryId],
    })
  ).id;
  const photo = await api(owner, A, 'POST', '/inventory/products/image', { id: productId, image: 'catalog:hospitality/cafe_con_leche' });
  expect(photo.status, JSON.stringify(photo.data)).toBe(200);
  // A customer's phone: no session of the business.
  visitor = await browser.newContext({ viewport: SIZES[0] });
  page = await visitor.newPage();
});

test.afterAll(async () => {
  try {
    if (tableId) forgetOnlineOrdersOf(tableId);
    if (productId) await api(owner, A, 'POST', '/inventory/products/delete', { id: productId });
    if (categoryId) await api(owner, A, 'POST', '/inventory/categories/delete', { id: categoryId });
    if (tableId) await api(owner, A, 'POST', '/table/tables/delete', { id: tableId });
    if (zoneId) await api(owner, A, 'POST', '/table/zones/delete', { id: zoneId });
  } finally {
    await letOnlineOrdersGo(owner, turnedOn, visitor);
  }
});

test('ONLINE_ORDER-F03: the table’s QR opens its menu on a phone; a regenerated QR no longer does', async () => {
  const code = await regenerate();
  await page.goto(`${A}/p/a/order/${code}`);
  const view = shown(page);
  await expect(view.locator('[data-testid=oo-menu-table]')).toHaveText(`Table 903 · ${ZONE}`);
  const dish = view.locator(`[data-testid=oo-menu-dish-${productId}]`);
  await expect(dish).toContainText(DISH);
  await expect(dish).toContainText('Six, of ham');
  await expect(dish).toContainText('Allergens: Gluten, Milk');
  await expect(dish).toContainText('€7.50');
  // Its photo, served to a phone without a session.
  await expect.poll(() => dish.locator('img').evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  // With Ionic's gap between the photo and the dish's name, which used to touch it (hub#4955).
  const photoGap = () =>
    dish.evaluate((row) => {
      const photo = row.querySelector('ion-thumbnail')!.getBoundingClientRect();
      return row.querySelector('ion-label')!.getBoundingClientRect().left - photo.right;
    });
  expect(await photoGap()).toBeGreaterThanOrEqual(16);
  const group = view.locator('[data-testid=oo-menu-group]', { has: page.locator(`[data-testid=oo-menu-dish-${productId}]`) });
  await expect(group.locator('ion-list-header')).toHaveText(CATEGORY);

  for (const size of SIZES) {
    await page.setViewportSize(size);
    await dish.scrollIntoViewIfNeeded();
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-TABLE-MENU-${size.label}`);
  }
  await page.setViewportSize(SIZES[0]);

  // The dish's sheet: what it is again, and its options when it has any (none here).
  await dish.click();
  const sheet = page.locator('[data-testid=oo-menu-sheet]').last();
  await expect(sheet).toContainText(DISH);
  await expect(sheet).toContainText('€7.50');
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-TABLE-MENU-dish-phone');
  await page.locator('[data-testid=oo-menu-sheet-cancel]').last().click();

  // The owner regenerates the table's QR: the printed one, the old address, opens nothing of the business.
  await regenerate();
  await page.goto(`${A}/p/a/order/${code}`);
  const gone = shown(page).locator('[data-testid=oo-menu-not-active]');
  await expect(gone).toContainText('This QR is no longer active');
  await expect(shown(page)).not.toContainText(DISH);
  await expect(shown(page)).not.toContainText(ZONE);
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-TABLE-MENU-not-active-phone');
});

test('ONLINE_ORDER-F04: the customer sends their order from the table; a QR regenerated meanwhile sends nothing', async () => {
  const orders = () => psql(`select count(*) || ':' || coalesce(sum(total), 0) from online_order_order where table_id = '${tableId}'`);
  const code = await regenerate();
  await page.setViewportSize(SIZES[0]);
  await page.goto(`${A}/p/a/order/${code}`);
  const view = shown(page);
  const focused = () => page.evaluate(() => document.activeElement?.getAttribute('data-testid'));
  await view.locator(`[data-testid=oo-menu-dish-${productId}]`).click();
  // Opened on what the dish is, not in a field: a phone does not raise its keyboard.
  await expect.poll(focused).toBe('oo-dish-about');
  await page.locator('[data-testid=oo-dish-qty-plus]').last().click();
  await page.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  const bar = page.locator('[data-testid=oo-order-view]');
  await expect(bar).toHaveText('View order (2) · €15.00');
  await bar.click();
  await expect.poll(focused).toBe('oo-order-lines');
  const order = page.locator('[data-testid=oo-order-sheet]').last();
  await expect(order).toContainText(DISH);
  await expect(order.locator('[data-testid=oo-order-total]')).toContainText('€15.00');
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-ORDER-${size.label}`);
  }
  await page.setViewportSize(SIZES[0]);
  await page.locator('[data-testid=oo-order-sheet-submit]').last().click();
  await expect(view.locator('[data-testid=oo-sent-orders]')).toContainText('The restaurant will confirm it shortly.');
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-ORDER-sent-phone');
  expect(orders()).toBe('1:1500');

  // The owner regenerates the table's QR while the next order is in the basket: sending it saves nothing.
  await view.locator(`[data-testid=oo-menu-dish-${productId}]`).click();
  await page.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  await regenerate();
  await bar.click();
  await page.locator('[data-testid=oo-order-sheet-submit]').last().click();
  await expect(order).toContainText('This QR is no longer active');
  await untilStill(page);
  await capture(page, 'ONLINE-ORDER-ORDER-refused-phone');
  expect(orders()).toBe('1:1500');
});

// The dish's sheet and the order open on what they show, which nobody presses: no focus ring around it. Opened with
// the keyboard, Chrome rings what a script focuses next, as Safari on an iPhone always does.
test('ONLINE_ORDER-F03, ONLINE_ORDER-F04: the dish and the order open on what they show, with no ring around it', async () => {
  const code = await regenerate();
  await page.setViewportSize(SIZES[0]);
  await page.goto(`${A}/p/a/order/${code}`);
  const focused = () =>
    page.evaluate(() => {
      const box = document.activeElement;
      return box ? `${box.getAttribute('data-testid')} ${getComputedStyle(box).outlineStyle}` : '';
    });
  // Ionic's item and button press with Enter on their own native button.
  await shown(page).locator(`[data-testid=oo-menu-dish-${productId}] button`).press('Enter');
  await expect.poll(focused).toBe('oo-dish-about none');
  await page.locator('[data-testid=oo-menu-sheet-submit]').last().locator('button').press('Enter');
  // Closed, it gives the focus back to the dish: the order opens after that.
  await expect(page.locator('[data-testid=oo-menu-sheet]').last()).toBeHidden();
  await page.locator('[data-testid=oo-order-view] button').press('Enter');
  await expect.poll(focused).toBe('oo-order-lines none');
});
