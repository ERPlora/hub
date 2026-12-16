// flow: BASE-F05 SALES_ORDER-F02 EXPENSE-F18
// Touching another tab of the bar at the bottom with something not saved asks «Discard changes?». «Keep editing» stays
// on the screen with the bar still on the screen's tab, and touching the same tab again asks again; «Discard changes»
// then goes to it. In Sales orders with an order half taken (on a tablet held upright) and in Expenses' settings with
// the days before the due date changed (on a tablet held sideways), as the QA saw it, in Spanish.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { hostPage, signedInSpanish } from './login';
import { shown, testid } from './page-on-view';
import { cleanSalesOrders, shopFor } from './sales-order-helpers';
import { A } from './stack';

const UPRIGHT = { width: 820, height: 1180 };
const SIDEWAYS = { width: 1180, height: 820 };
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  const { context } = await hostPage(browser, A);
  await turnOnMissing(context, A, ['sales_order', 'expense'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  cleanSalesOrders();
  const { context } = await hostPage(browser, A);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

const question = (page: Page): Locator => page.locator('ion-modal.ep-confirm-dialog').last();
const tab = (page: Page, id: string): Locator => shown(page).locator(`ion-footer [data-testid=tab-${id}]`);

async function touchTab(page: Page, id: string, choice: 'keep' | 'discard'): Promise<void> {
  await tab(page, id).click();
  const asked = question(page);
  await expect(asked, `touching «${id}» asks`).toBeVisible();
  await asked.locator(choice === 'keep' ? '.ep-form-modal__cancel' : '.ep-form-modal__submit').click();
  await expect(asked).toBeHidden();
}

/** On `path` with a change not saved: «Keep editing» twice on the tab `other`, then «Discard changes» goes to it. */
async function keepsTheScreensTab(page: Page, path: string, own: string, other: { id: string; path: string }, shot: string): Promise<void> {
  for (const time of ['first', 'second']) {
    await touchTab(page, other.id, 'keep');
    expect(new URL(page.url()).pathname, `${time} «Keep editing» stays`).toBe(path);
    await expect(tab(page, own), `${time} «Keep editing»: the bar marks the screen's tab`).toHaveClass(/segment-button-checked/);
    await expect(tab(page, other.id)).not.toHaveClass(/segment-button-checked/);
  }
  await capture(page, shot);
  await touchTab(page, other.id, 'discard');
  await expect.poll(() => new URL(page.url()).pathname).toBe(other.path);
  await expect(tab(page, other.id)).toHaveClass(/segment-button-checked/);
}

test('SALES_ORDER-F02: an order half taken keeps «New order» marked after «Keep editing», and «Orders» asks again', async ({
  browser,
}) => {
  const { context, page } = await signedInSpanish(browser, UPRIGHT, '/sales_order/new');
  try {
    const shop = await shopFor(context, `tabs${Date.now().toString(36)}`);
    await page.goto(`${A}/sales_order/new`);
    await testid(page, 'sales-order-customers-search').locator('input').fill(shop.bar.name);
    await shown(page).locator('[data-testid=sales-order-customers-row]', { hasText: shop.bar.name }).click();
    await testid(page, 'sales-order-see-catalog').click();
    await testid(page, `sales-order-product-${shop.beer.id}-quantity-plus`).click();
    await keepsTheScreensTab(page, '/sales_order/new', 'new', { id: 'orders', path: '/sales_order/orders' }, 'unsaved-tabbar-sales-order-820x1180');
  } finally {
    await context.close();
  }
});

test('EXPENSE-F18: the settings with a day changed keep «Settings» marked after «Keep editing», and «Dashboard» asks again', async ({
  browser,
}) => {
  const { context, page } = await signedInSpanish(browser, SIDEWAYS, '/expense/settings');
  try {
    const days = testid(page, 'expense-settings-remind_days').locator('input');
    await days.fill(`${Number((await days.inputValue()) || '0') + 2}`);
    await days.blur();
    await keepsTheScreensTab(page, '/expense/settings', 'settings', { id: 'dashboard', path: '/expense/dashboard' }, 'unsaved-tabbar-expense-1180x820');
  } finally {
    await context.close();
  }
});
