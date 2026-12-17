// A record opened from a list has an address of its own, as in Odoo, Shopify or Linear. In a window over the list
// (`open=<id>&modal=record`, kept by the list's DataTable; the discount rules' table writes it with its prefix,
// `rules.open`): a category, a service and a voucher of Services, a group of Customers, a product's card and a
// category of Inventory, a group of Modifiers, a table and a zone of Tables, and a discount rule and a price of a price
// list. As its own page: a session of Cash register, a customer's card and a price list. At 390, 834 and 1440 each one comes back after a reload, opens from its link in a new tab, closes
// with Back and copies its link with «Copy link», which says so in a toast. Opened from a link with no list behind it,
// closing it puts the list in its place instead of adding an entry.
// flow: SERVICE-F07
// flow: CASH_REGISTER-F11
// flow: CUSTOMER-F03, CUSTOMER-F27
// flow: INVENTORY-F06, INVENTORY-F25
// flow: MODIFIER-F04
// flow: SERVICE-F02, SERVICE-F13
// flow: TABLE-F04, TABLE-F06
// flow: PRICING-F06, PRICING-F08, PRICING-F11
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { forgetSessions, freshSession } from './cash-session-helpers';
import { createCard, e2eName, cleanUp as cleanCustomers } from './customer-helpers';
import { api } from './hub-api';
import { cleanInventory, createCategory, createProduct, stamp } from './inventory-helpers';
import { cleanPricing, CODE, createProduct as createPricedProduct, newList, newRule } from './pricing-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { cleanUp, named, post } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const COPIED = /^(Link copied|Enlace copiado)$/;
const MODIFIER_GROUP = 'E2E Rec';
/** The zones of this spec, and the tables in them. */
const ZONES = "select id from table_zone where name like 'E2E Rec %'";
const opened = new Set<string>();

test.afterAll(() => {
  cleanUp();
  forgetSessions(opened);
  cleanCustomers();
  cleanInventory();
  psql(`delete from modifier_modifiergroup where name like '${MODIFIER_GROUP} %'`);
  cleanPricing();
  psql([`delete from table_table where zone_id in (${ZONES})`, `delete from table_zone where id in (${ZONES})`].join('; '));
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
  /** The prefix its table writes its parameters with (`rules.` for the second table of a screen). */
  prefix?: string;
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
  const prefix = (record.prefix ?? '').replaceAll('.', '\\.');
  const searched = new RegExp(`[?&]${prefix}search=`);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(record.list);
    await record.row(page).click();
    await record.shows(page);
    await expect(page).toHaveURL(new RegExp(`[?&]${prefix}open=${record.id}&${prefix}modal=record$`));
    await expect(page).toHaveURL(searched);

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
    await expect(page).toHaveURL(searched);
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
    await expect(page).toHaveURL(searched);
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

test('SERVICE-F02: a service opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/service/services');
  const name = named('Record service');
  const service = await post<{ id: string }>(context, '/service/services', { name, price: 2000, duration_minutes: 30, tax_category_key: 'service.generic' });
  const window = modal('service-form');
  await opensInItsWindow(page, context, {
    list: `${A}/service/services?search=${encodeURIComponent(name)}`,
    id: service.id,
    row: rowOf('service-services', service.id),
    window,
    shows: (tab) => holds(window(tab), 'service-form-name', name),
    copy: 'service-form-copy-link',
    close: 'service-form-close',
    shot: 'service',
  });
});

test('SERVICE-F13: a voucher opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/service/packages');
  const service = await post<{ id: string }>(context, '/service/services', { name: named('Record cut'), price: 2000, duration_minutes: 30, tax_category_key: 'service.generic' });
  const name = named('Record voucher');
  const voucher = await post<{ id: string }>(context, '/service/packages', { name, max_uses: 5, items: [{ service_id: service.id }] });
  const window = modal('service-package-form');
  await opensInItsWindow(page, context, {
    list: `${A}/service/packages?search=${encodeURIComponent(name)}`,
    id: voucher.id,
    row: rowOf('service-packages', voucher.id),
    window,
    shows: (tab) => holds(window(tab), 'service-package-form-name', name),
    copy: 'service-package-form-copy-link',
    close: 'service-package-form-close',
    shot: 'voucher',
  });
});

test('TABLE-F06: a zone opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/table/zones');
  const name = `E2E Rec ${stamp()}`;
  const zone = await post<{ id: string }>(context, '/table/zones', { name });
  const window = modal('table-zone-form');
  await opensInItsWindow(page, context, {
    list: `${A}/table/zones?search=${encodeURIComponent(name)}`,
    id: zone.id,
    row: rowOf('table-zones', zone.id),
    window,
    shows: (tab) => holds(window(tab), 'table-zone-form-name', name),
    copy: 'table-zone-form-copy-link',
    close: 'table-zone-form-close',
    shot: 'zone',
  });
});

test('TABLE-F04: a table opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/table/tables');
  const zone = await post<{ id: string }>(context, '/table/zones', { name: `E2E Rec ${stamp()}` });
  const number = String(Date.now() % 1_000_000);
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number, capacity: 4 });
  const window = modal('table-form');
  await opensInItsWindow(page, context, {
    list: `${A}/table/tables?search=${number}`,
    id: table.id,
    row: rowOf('table-tables', table.id),
    window,
    shows: (tab) => holds(window(tab), 'table-form-number', number),
    copy: 'table-form-copy-link',
    close: 'table-form-close',
    shot: 'table',
  });
});

test('PRICING-F11: a discount rule opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/pricing/lists');
  const rule = await newRule(page, stamp(), 'R', { rule_type: 'fixed', amount: 50, applies_to: 'all' });
  const window = modal('pricing-rule-form');
  await opensInItsWindow(page, context, {
    prefix: 'rules.',
    list: `${A}/pricing/lists?view=rules&rules.search=${encodeURIComponent(rule.code)}`,
    id: rule.id,
    row: rowOf('pricing-rules', rule.id),
    window,
    shows: (tab) => holds(window(tab), 'pricing-rule-form-name', rule.name),
    copy: 'pricing-rule-form-copy-link',
    close: 'pricing-rule-form-close',
    shot: 'discount-rule',
  });
});

test('PRICING-F08: a price of a list opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/pricing/lists');
  const s = stamp();
  const list = await newList(page, s, 'P');
  const name = `E2E Pricing record ${s}`;
  const product = await createPricedProduct(context, name, `${CODE}-${s}`, 1500);
  const item = await post<{ id: string }>(context, '/pricing/price_items', { price_list_id: list.id, product_id: product.id, price: 1200 });
  const window = modal('pricing-item-form');
  await opensInItsWindow(page, context, {
    list: `${A}/pricing/lists/${list.id}?search=${encodeURIComponent(name)}`,
    id: item.id,
    row: rowOf('pricing-items', item.id),
    window,
    shows: (tab) => expect(window(tab).locator('ion-title')).toContainText(name),
    copy: 'pricing-item-form-copy-link',
    close: 'pricing-item-form-close',
    shot: 'price',
  });
});

test('PRICING-F06: a price list opens as its own page, comes back on a reload and from its link, and Back leaves it for the lists', async ({ page, context }) => {
  await login(page, A, '/pricing/lists');
  const list = await newList(page, stamp(), 'L');
  await opensAsItsPage(page, context, {
    list: `${A}/pricing/lists?search=${encodeURIComponent(list.code)}`,
    listPath: /\/pricing\/lists(\?.*)?$/,
    recordPath: new RegExp(`/pricing/lists/${list.id}$`),
    row: rowOf('pricing-lists', list.id),
    shows: (tab) => shown(tab).locator('[data-testid=pricing-detail-summary]'),
    listedAfterBack: false,
    copy: 'pricing-detail-copy-link',
    shot: 'price-list',
  });
});
