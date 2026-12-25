// The price of a set menu «to take away» whose dishes carry different VAT, in a business that sells with prices without
// VAT (Sales › Settings, «Prices include VAT» off): the order-ahead page and the menus' public page announce what the
// till charges for the first choice of each course, a 6,00 € pack of a sandwich at 10 % and a beer at 21 % at 6,81 €,
// and the order made with them comes to that. Seen at each size; the setting goes back as it was after the run, and the
// run's menu and products are removed.
// flow: COMBO-F17, ONLINE_ORDER-F03, ONLINE_ORDER-F09
import { expect, type Page, test } from '@playwright/test';

import { turnOnMissing } from './app-commands';
import { capture } from './captures';
import { call, menusAroundTheFile, product, STAMP, TAG } from './combo-menus-helpers';
import { api } from './hub-api';
import { type AheadRun, endAheadRun, startAheadRun } from './online-order-helpers';
import { shown } from './page-on-view';
import { A } from './stack';

const PACK = `${TAG} Pack IVA ${STAMP}`;
const PAID = /6[.,]81/;
const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

let started: AheadRun;
let carried = true;
let packId = '';
const choices: string[] = [];

menusAroundTheFile();

test.beforeAll(async ({ browser }) => {
  started = await startAheadRun(browser, STAMP, 'Pack', 1250, `P${STAMP.slice(-8)}`);
  const { owner, run } = started;
  await turnOnMissing(owner, A, ['combo'], run.turnedOn);
  const sandwich = await product(owner, 'VAT-SAND', 'Sandwich', 450);
  const beer = await product(owner, 'VAT-BEER', 'Beer', 200, 'restaurant.alcohol');
  packId = (await call<{ id: string }>(owner, 'POST', '/combo/combos', { name: PACK, price: 600, supply_kind: 'goods' }, 201)).id;
  for (const [name, dish] of [['Bite', sandwich], ['Drink', beer]] as const) {
    const course = await call<{ id: string }>(owner, 'POST', '/combo/groups', { combo_id: packId, name }, 201);
    const choice = await call<{ id: string }>(owner, 'POST', '/combo/options', { group_id: course.id, product_id: dish.id }, 201);
    choices.push(choice.id);
  }
  await call(owner, 'POST', '/combo/combos/publish', { id: packId });
  carried = (await call<{ default_tax_included: boolean }>(owner, 'GET', '/sale/settings')).default_tax_included;
  await call(owner, 'POST', '/sale/settings', { default_tax_included: false });
});

test.afterAll(async () => {
  try {
    await api(started.owner, A, 'POST', '/sale/settings', { default_tax_included: carried });
  } finally {
    await endAheadRun(started, []);
  }
});

async function atEachSize(phone: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of SIZES) {
    await phone.setViewportSize(size);
    await ready();
    await capture(phone, `${name}-${size.width}x${size.height}`);
  }
}

test('ONLINE_ORDER-F03, F09: the order page announces the set menu at what its order comes to', async () => {
  const { phone } = started;
  await phone.goto(`${A}/p/a/order`);
  const pack = shown(phone).locator(`[data-testid=oo-menu-combo-${packId}]`);
  await atEachSize(phone, 'online-order-set-menu-vat', () => expect(pack).toContainText(PAID));
  await pack.click();
  const sheet = phone.locator('[data-testid=oo-menu-sheet]').last();
  for (const choice of choices) await sheet.locator(`[data-testid=oo-pick-check-${choice}]`).click();
  await phone.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  await phone.locator('[data-testid=oo-order-view]').click();
  const order = phone.locator('[data-testid=oo-order-sheet]').last();
  await expect(order.locator('[data-testid=oo-order-total]')).toContainText(PAID);
});

test('COMBO-F17: the menus’ public page announces it at the same price', async () => {
  const { phone } = started;
  await phone.goto(`${A}/p/a/menu?menu=${packId}`);
  const price = shown(phone).locator(`[data-testid=combo-door-menu-${packId}-price]`);
  await atEachSize(phone, 'combo-public-menu-vat', () => expect(price).toContainText(PAID));
});
