// The tab bar of Online orders: the owner goes from QR codes to Orders and Settings, and back, by its tabs, at each size
// and in Spanish too; an employee, who may only see the orders, gets the Orders tab alone. The app is turned off again
// after the run if the run turned it on.
// flow: ONLINE_ORDER-F02, ONLINE_ORDER-F05, ONLINE_ORDER-F07

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtEachSize } from './screen';
import { A } from './stack';

let owner: { context: BrowserContext; page: Page };
const turnedOn: string[] = [];

const tabs = (page: Page) => shown(page).locator('ion-footer ion-segment-button');
const tab = (page: Page, id: string) => shown(page).locator(`[data-testid=tab-${id}]`);
/** The list `table` of the page on view, once it has its rows or says it has none. */
const listed = (page: Page, table: string) =>
  shown(page).locator(`[data-testid=${table}-empty], [data-testid=${table}-row]`).first();

test.beforeAll(async ({ browser }) => {
  owner = await hostPage(browser, A, { next: '/' });
  await turnOnMissing(owner.context, A, ['online_order'], turnedOn);
  await saveSessionForTheSweep(owner.context);
});

test.afterAll(async () => {
  try {
    await turnOffTurnedOn(owner.context, A, turnedOn);
  } finally {
    await owner.context.close();
  }
});

test('ONLINE_ORDER-F07: the owner reaches Orders and Settings from QR codes by their tabs', async () => {
  const { page } = owner;
  await page.goto(`${A}/online_order/qr-codes`);
  await expect(tabs(page)).toHaveText(['QR codes', 'Orders', 'Settings']);
  await expect(shown(page).locator('ion-title')).toContainText('Online orders');
  await expect(listed(page, 'online-order-qr')).toBeVisible();
  await capturedAtEachSize(page, 'ONLINE-ORDER-TABS', 'tab-qr-codes');

  await tab(page, 'orders').click();
  await expect(page).toHaveURL(`${A}/online_order/orders`);
  await expect(listed(page, 'online-order-orders')).toBeVisible();

  await tab(page, 'settings').click();
  await expect(page).toHaveURL(`${A}/online_order/settings`);
  await expect(shown(page).locator('[data-testid=online-order-settings]')).toBeVisible();
  await expect(tab(page, 'settings')).toHaveClass(/segment-button-checked/);

  await tab(page, 'qr-codes').click();
  await expect(page).toHaveURL(`${A}/online_order/qr-codes`);
});

test('the tabs of Online orders read in Spanish at each size', async ({ browser }) => {
  const spanish = await signedInSpanish(browser, { width: 1440, height: 900 }, '/online_order/settings');
  try {
    await expect(tabs(spanish.page)).toHaveText(['Códigos QR', 'Pedidos', 'Ajustes']);
    await expect(shown(spanish.page).locator('ion-title')).toContainText('Pedidos online');
    await expect(shown(spanish.page).locator('[data-testid=online-order-zones-none], [data-testid=online-order-zones-empty], [data-testid=online-order-zones-row]').first()).toBeVisible();
    await capturedAtEachSize(spanish.page, 'ONLINE-ORDER-TABS-es', 'tab-settings');
  } finally {
    await spanish.context.close();
  }
});

test('ONLINE_ORDER-F05: an employee, who may only see the orders, gets the Orders tab alone', async ({ browser }) => {
  const employee = await hostPage(browser, A, { next: '/online_order/orders', credentials: EMPLOYEE });
  try {
    await expect(tabs(employee.page)).toHaveText(['Orders']);
  } finally {
    await employee.context.close();
  }
});
