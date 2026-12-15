// A set menu ordered from the table's QR whose dish asks options, end to end in a browser: the restaurant's menu has a
// steak among its mains that asks its doneness (one, required) and takes cheese (+€1.00). On a phone without a session,
// picking the steak in the menu's card asks its options right under its course, «Add» waits until the doneness is
// chosen and adds the cheese to the price, and the order names them with the steak and is sent with them. The staff
// accepts it from the list of orders and the table's check has the menu with the steak's options, as the till would
// have added it. The run's table, zone, menu, steak and groups are removed after it.
// flow: ONLINE_ORDER-F03, ONLINE_ORDER-F04, SALE-F42

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { endPhoneRun, newTableCode, type PhoneRun, runTable, startPhoneRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';
import { stamp } from './sale-helpers';

const RUN = stamp();
const ZONE = `e2e Menu options ${RUN}`;
const STEAK = `e2e Steak ${RUN}`;
const MENU = `e2e QR Menu ${RUN}`;
const DONENESS = `E2E OOM ${RUN} Doneness`;
const EXTRAS = `E2E OOM ${RUN} Extras`;
const LIST = 'online-order-orders';

let started: PhoneRun;
const ids = { combo: '', steak: '', rare: '', cheese: '' };

async function post(owner: BrowserContext, path: string, body: unknown): Promise<string> {
  const made = await api<{ id: string }>(owner, A, 'POST', path, body);
  expect(made.status, `${path} ${JSON.stringify(made.data)}`).toBe(201);
  return made.data.id;
}

/** The run's menu and groups of options, gone. */
function forgetTheMenu(): void {
  const combos = `select id from combo_combo where name = '${MENU}'`;
  const groups = `select id from modifier_modifiergroup where name in ('${DONENESS}', '${EXTRAS}')`;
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

test.beforeAll(async ({ browser }) => {
  started = await startPhoneRun(browser, ZONE, { name: STEAK, sku: `E2E-OOM-${RUN}`, price: 1800 });
  const { owner, run } = started;
  await turnOnMissing(owner, A, ['combo', 'modifier'], run.turnedOn);
  ids.combo = await post(owner, '/combo/combos', { name: MENU, price: 1350, tax_category_key: 'product.generic' });
  await post(owner, '/combo/groups', { combo: MENU, name: 'Mains' });
  ids.steak = await post(owner, '/combo/options', { combo: MENU, group: 'Mains', product_id: run.productId, price_delta: 200 });
  await post(owner, '/modifier/groups', { name: DONENESS, min_choices: 1, max_choices: 1 });
  ids.rare = await post(owner, '/modifier/options', { group: DONENESS, name: 'Rare', price_delta: 0 });
  await post(owner, '/modifier/groups', { name: EXTRAS, max_choices: 2 });
  ids.cheese = await post(owner, '/modifier/options', { group: EXTRAS, name: 'Cheese', price_delta: 100 });
  for (const group of [DONENESS, EXTRAS]) await post(owner, '/modifier/links/attach', { group, product_id: run.productId });
});

test.afterAll(async () => {
  forgetTheMenu();
  if (started) await endPhoneRun(started);
});

async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await ready();
    await untilStill(page);
    await capture(page, `ONLINE-ORDER-MENU-OPTIONS-${name}-${size.width}x${size.height}`);
  }
  await page.setViewportSize(THREE_SIZES[0]);
}

/** The options of the steak in the menu of the table's open check, by name. */
function checkSteakOptions(tableId: string): string {
  return psql(
    `select l.unit_price || ' ' || string_agg(o->>'name', ', ') from table_tablesession s
       join sale_orderline l on l.order_id = s.order_id, jsonb_array_elements(l.combo->'components'->0->'options') o
       where s.table_id = '${tableId}' and s.status = 'open' group by l.unit_price`,
  );
}

test('ONLINE_ORDER-F04: the dish of a menu ordered by QR asks its options, is sent with them and is accepted', async () => {
  const { owner, page, phone } = started;
  const tableId = await runTable(started, '941');
  await phone.goto(`${A}/p/a/order/${await newTableCode(owner, tableId)}`);
  await shown(phone).locator(`[data-testid=oo-menu-combo-${ids.combo}]`).click();
  const sheet = phone.locator('[data-testid=oo-menu-sheet]').last();
  await sheet.locator(`[data-testid=oo-pick-check-${ids.steak}]`).click();
  const options = sheet.locator(`[data-testid=oo-menu-dish-options-${ids.steak}]`);
  await expect(options).toContainText(DONENESS);
  const add = sheet.locator('[data-testid=oo-menu-sheet-submit]');
  await expect(add).toHaveJSProperty('disabled', true);
  await options.locator(`[data-testid=oo-pick-check-${ids.rare}]`).click();
  await options.locator(`[data-testid=oo-pick-check-${ids.cheese}]`).click();
  // 13,50 + 2,00 (the steak) + 1,00 (its cheese).
  await expect(add).toHaveText('Add · €16.50');
  await atEachSize(phone, 'sheet', async () => {
    await options.scrollIntoViewIfNeeded();
    await expect(add).toBeVisible();
  });
  await add.click();

  await phone.locator('[data-testid=oo-order-view]').click();
  const order = phone.locator('[data-testid=oo-order-sheet]').last();
  await expect(order).toContainText(`${STEAK} (Rare, Cheese)`);
  await atEachSize(phone, 'order', async () => {
    await expect(order.locator('[data-testid=oo-order-sheet-submit]')).toBeInViewport({ ratio: 1 });
  });
  await order.locator('[data-testid=oo-order-sheet-submit]').click();
  await expect(shown(phone).locator('[data-testid=oo-sent-orders]')).toContainText(`${STEAK} (Rare, Cheese)`);

  const orderId = psql(`select id from online_order_order where table_id = '${tableId}'`);
  await page.goto(`${A}/online_order/orders`);
  const row = shown(page).locator(`[data-testid=${LIST}-row][data-id="${orderId}"]`);
  await expect(row).toContainText(`${STEAK} (Rare, Cheese)`);
  await atEachSize(page, 'orders', async () => {
    await expect(row).toBeVisible();
  });
  await page.setViewportSize(THREE_SIZES[2]);
  await rowAction(page, LIST, orderId, 'accept');
  await expect(row).toHaveCount(0);
  expect(checkSteakOptions(tableId)).toBe('1650 Rare, Cheese');
});
