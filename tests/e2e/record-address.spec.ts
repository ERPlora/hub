// A record opened from a list has an address of its own, as in Odoo, Shopify or Linear. In a window over the list
// (`open=<id>&modal=record`, kept by the list's DataTable): a category of Services, a group of Customers, a product's
// card and a category of Inventory and a group of Modifiers. As its own page: a session of Cash register and a
// customer's card. At 390, 834 and 1440 each one comes back after a reload, opens from its link in a new tab, closes
// with Back and copies its link with «Copy link», which says so in a toast. Opened from a link with no list behind it,
// closing it puts the list in its place instead of adding an entry.
// flow: SERVICE-F07
// flow: CASH_REGISTER-F11
// flow: CUSTOMER-F03, CUSTOMER-F27
// flow: INVENTORY-F06, INVENTORY-F25
// flow: MODIFIER-F04
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { createCard, e2eName, cleanUp as cleanCustomers } from './customer-helpers';
import { api } from './hub-api';
import { cleanInventory, createCategory, createProduct, stamp } from './inventory-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, named, post } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const COPIED = /^(Link copied|Enlace copiado)$/;
const MODIFIER_GROUP = 'E2E Rec';
const opened = new Set<string>();

test.afterAll(() => {
  cleanUp();
  forgetSessions(opened);
  cleanCustomers();
  cleanInventory();
  psql(`delete from modifier_modifiergroup where name like '${MODIFIER_GROUP} %'`);
});

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
});

/** «Copy link» copies the address on view and says so. On a narrow page the bar's actions are in its «⋮». */
async function copiesItsLink(page: Page, button: string): Promise<void> {
  const copy = page.locator(`[data-testid=${button}]:visible`);
  if (!(await copy.isVisible())) await shown(page).getByTestId('topbar-more').click();
  await copy.click();
  await expect(toastSaying(page, COPIED)).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
}

/** A new tab of the same browser on `url`, at `size`. */
async function newTab(context: BrowserContext, url: string, size: { width: number; height: number }): Promise<Page> {
  const tab = await context.newPage();
  await tab.setViewportSize(size);
  await tab.goto(url);
  return tab;
}

const entries = (page: Page): Promise<number> => page.evaluate(() => window.history.length);

/** A record that opens in a window over its list. */
interface InAWindow {
  /** Its list, searched down to it. */
  list: string;
  id: string;
  row: (tab: Page) => Locator;
  window: (tab: Page) => Locator;
  /** Waits until the window shows the record. */
  shows: (tab: Page) => Promise<void>;
  copy: string;
  close: string;
  shot: string;
}

async function opensInItsWindow(page: Page, context: BrowserContext, record: InAWindow): Promise<void> {
  const close = (tab: Page) => record.window(tab).locator(`[data-testid=${record.close}]`).click();
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(record.list);
    await record.row(page).click();
    await record.shows(page);
    await expect(page).toHaveURL(new RegExp(`[?&]open=${record.id}&modal=record$`));
    await expect(page).toHaveURL(/[?&]search=/);

    await page.reload();
    await record.shows(page);
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);
    const link = page.url();

    // Reloaded over its list, its own button goes back to the list: Forward opens the record again, which a second
    // entry of the list put in its place would not.
    await close(page);
    await expect(record.window(page)).toBeHidden();
    await expect(page).not.toHaveURL(/open=|modal=/);
    await expect(page).toHaveURL(/[?&]search=/);
    await page.goForward();
    await expect(page).toHaveURL(link);
    await record.shows(page);

    const shared = await newTab(context, link, size);
    await record.shows(shared);
    const before = await entries(shared);
    await close(shared);
    await expect(record.window(shared)).toBeHidden();
    await expect(shared).not.toHaveURL(/open=|modal=/);
    await expect(record.row(shared)).toBeVisible();
    expect(await entries(shared)).toBe(before);
    await shared.close();

    await page.goBack();
    await expect(record.window(page)).toBeHidden();
    await expect(page).not.toHaveURL(/open=|modal=/);
    await expect(page).toHaveURL(/[?&]search=/);
    await expect(record.row(page)).toBeVisible();
  }
}

/** A record that opens as its own page. */
interface InItsPage {
  list: string;
  /** The address of the list, which the record's own Back leaves. */
  listPath: RegExp;
  recordPath: RegExp;
  row: (tab: Page) => Locator;
  shows: (tab: Page) => Locator;
  /** Back from a link lands on the whole list, where the record's row is on its first page. */
  listedAfterBack: boolean;
  copy: string;
  shot: string;
}

async function opensAsItsPage(page: Page, context: BrowserContext, record: InItsPage): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(record.list);
    await record.row(page).click();
    await expect(page).toHaveURL(record.recordPath);
    await expect(record.shows(page)).toBeVisible();

    await page.reload();
    await expect(record.shows(page)).toBeVisible();
    await capture(page, `RECORD-ADDRESS-${record.shot}-${size.label}`);
    await copiesItsLink(page, record.copy);

    const shared = await newTab(context, page.url(), size);
    await expect(record.shows(shared)).toBeVisible();
    const before = await entries(shared);
    await shown(shared).locator('[data-testid=topbar-back]').click();
    await expect(shared).toHaveURL(record.listPath);
    if (record.listedAfterBack) await expect(record.row(shared)).toBeVisible();
    expect(await entries(shared)).toBe(before);
    await shared.close();

    await page.goBack();
    await expect(page).toHaveURL(record.listPath);
    await expect(record.row(page)).toBeVisible();
  }
}

/** A name input of a form window, holding `name`. */
const holds = (window: Locator, testid: string, name: string) => expect(window.locator(`[data-testid=${testid}] input`)).toHaveValue(name);
const rowOf = (testid: string, id: string) => (tab: Page) => shown(tab).locator(`[data-testid=${testid}-row][data-id="${id}"]`);
const modal = (testid: string) => (tab: Page) => tab.locator(`ion-modal[data-testid=${testid}]`);

test('SERVICE-F07: a category opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/service/categories');
  const name = named('Record');
  const category = await post<{ id: string }>(context, '/service/categories', { name });
  const window = modal('service-category-form');
  await opensInItsWindow(page, context, {
    list: `${A}/service/categories?search=${encodeURIComponent(name)}`,
    id: category.id,
    row: rowOf('service-categories', category.id),
    window,
    shows: (tab) => holds(window(tab), 'service-category-form-name', name),
    copy: 'service-category-form-copy-link',
    close: 'service-category-form-close',
    shot: 'category',
  });
});

test('CUSTOMER-F27: a group of customers opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/customer/groups');
  const name = e2eName('Record');
  const group = await post<{ id: string }>(context, '/customer/groups', { name });
  const window = modal('customer-group-form');
  await opensInItsWindow(page, context, {
    list: `${A}/customer/groups?search=${encodeURIComponent(name)}`,
    id: group.id,
    row: rowOf('customer-groups', group.id),
    window,
    shows: (tab) => holds(window(tab), 'customer-group-form-name', name),
    copy: 'customer-group-form-copy-link',
    close: 'customer-group-form-close',
    shot: 'customer-group',
  });
});

test('INVENTORY-F25: a product card opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/inventory/products');
  const sku = `E2E-REC-${stamp()}`;
  const product = await createProduct(context, { name: `E2E Record ${sku}`, sku });
  const window = modal('inventory-product-detail');
  await opensInItsWindow(page, context, {
    list: `${A}/inventory/products?search=${encodeURIComponent(sku)}`,
    id: product.id,
    row: rowOf('inventory-products', product.id),
    window,
    shows: (tab) => expect(window(tab).locator('[data-testid=inventory-product-detail-sku]')).toContainText(sku),
    copy: 'inventory-product-detail-copy-link',
    close: 'inventory-product-detail-close',
    shot: 'product',
  });
});

test('INVENTORY-F06: a category of products opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/inventory/categories');
  const name = `E2E Record ${stamp()}`;
  const id = await createCategory(context, name, 999);
  const window = modal('inventory-category-form');
  await opensInItsWindow(page, context, {
    list: `${A}/inventory/categories?search=${encodeURIComponent(name)}`,
    id,
    row: rowOf('inventory-categories', id),
    window,
    shows: (tab) => holds(window(tab), 'inventory-category-name', name),
    copy: 'inventory-category-form-copy-link',
    close: 'inventory-category-form-close',
    shot: 'inventory-category',
  });
});

test('MODIFIER-F04: the sheet of a group opens at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/modifier/groups');
  const name = `${MODIFIER_GROUP} ${stamp()}`;
  const created = await api<{ id: string }>(context, A, 'POST', '/modifier/groups', { name, min_choices: 0, max_choices: 1 });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  const window = modal('modifier-sheet');
  await opensInItsWindow(page, context, {
    list: `${A}/modifier/groups?search=${encodeURIComponent(name)}`,
    id: created.data.id,
    row: rowOf('modifier-groups', created.data.id),
    window,
    shows: (tab) => expect(window(tab).locator('[data-testid=modifier-sheet-title]')).toContainText(name),
    copy: 'modifier-sheet-copy-link',
    close: 'modifier-sheet-close',
    shot: 'modifier-group',
  });
});

test('CASH_REGISTER-F11: a session opens as its own page, comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/cash_register/sessions');
  const session = await freshSession(context, opened);
  await opensAsItsPage(page, context, {
    list: `${A}/cash_register/sessions`,
    listPath: /\/cash_register\/sessions$/,
    recordPath: new RegExp(`/cash_register/sessions/${session}$`),
    row: rowOf('cash-register-sessions', session),
    shows: (tab) => shown(tab).locator('[data-testid=cash-register-detail-title]'),
    listedAfterBack: true,
    copy: 'cash-register-detail-copy-link',
    shot: 'session',
  });
});

test('CUSTOMER-F03: a customer card opens as its own page, comes back on a reload and from its link, and Back leaves it for the list', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Record card') });
  await opensAsItsPage(page, context, {
    list: `${A}/customer/customers?search=${encodeURIComponent(card.name)}`,
    listPath: /\/customer\/customers(\?.*)?$/,
    recordPath: new RegExp(`/customer/customers/${card.id}$`),
    row: rowOf('customer-list', card.id),
    shows: (tab) => shown(tab).locator('[data-testid=customer-detail-blocks]'),
    listedAfterBack: false,
    copy: 'customer-detail-copy-link',
    shot: 'customer-card',
  });
});
