// flow: MODIFIER-F06
// An option that repeats («Cheese», up to three) counts each tap on its own face: the button says «× 1», then «× 2».
// A tablet repeats a tap about 0.15 s after the first, on the same spot, and two taps on the same option ask for two,
// as two taps on a product of the till or on the «+» of a quantity do. By touch, a double tap on it counts two.
import { type BrowserContext, expect, test } from '@playwright/test';

import { touchTwice } from './click-landing';
import { api } from './hub-api';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { cleanSales, stamp } from './sale-helpers';
import { A } from './stack';
import { settled } from './still';

const RUN = stamp();
const GROUP = `E2E Counting Option ${RUN}`;

let burger: Product;
let cheese: string;

function cleanRun(): void {
  const own = "select id from modifier_modifiergroup where name like 'E2E Counting Option %'";
  psql(
    [
      `delete from modifier_modifierlink where group_id in (${own})`,
      `delete from modifier_modifieroption where group_id in (${own})`,
      `delete from modifier_modifiergroup where id in (${own})`,
    ].join('; '),
  );
}

async function post<T>(context: BrowserContext, path: string, body: unknown): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBe(201);
  return res.data;
}

test.use({ hasTouch: true, viewport: { width: 1280, height: 761 } });

test.beforeAll(async ({ browser }) => {
  cleanRun();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  burger = await createProduct(context, { name: `E2E Counted ${RUN}`, sku: `E2E-CNT-${RUN}`, price: 800, tax_category_key: 'restaurant.food' });
  const group = await post<{ id: string }>(context, '/modifier/groups', { name: GROUP, max_choices: 3, allow_repeat: true });
  cheese = (await post<{ id: string }>(context, '/modifier/options', { group_id: group.id, name: 'Cheese', price_delta: 100 })).id;
  await post(context, '/modifier/links/attach', { group_id: group.id, product_id: burger.id });
  await context.close();
});

test.afterAll(() => {
  cleanRun();
  cleanSales();
  cleanInventory();
});

test('MODIFIER-F06: a double tap on an option that repeats counts two', async ({ page }) => {
  await login(page, A, '/sale/pos');
  await shown(page).locator(`[data-testid=pos-product-${burger.id}]`).tap();
  const sheet = page.locator('ion-modal[data-testid=pos-options]');
  await expect(sheet).toBeVisible();
  await settled(page);

  await touchTwice(page, sheet.locator(`[data-testid=pos-option-${cheese}]`));
  await settled(page);

  await expect(sheet.locator(`[data-testid=pos-option-count-${cheese}]`)).toContainText('2');
});
