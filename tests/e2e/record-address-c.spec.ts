// A record of Sales, Menus and Redsys opens at an address of its own. A section, a quick note, a sale's document and an
// online payment open in a window over their list (`open=<id>&modal=record`, kept by the list's DataTable); a menu is
// its own page. At 390, 834 and 1440 each window comes back after a reload, opens from its link in a new tab, closes
// with its own button and with Back, and copies its link with «Copy link», which says so in a toast; the menu's page
// copies its link from its top bar and opens from it in a new tab.
// flow: SALE-F29, SALE-F35, SALE-F36
// flow: COMBO-F05
// flow: REDSYS-F08
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanInventory, createProduct } from './inventory-helpers';
import { snapshotSeries } from './invoice-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { allowsTheClipboard, copiesItsLink, holds, modal, newTab, opensInItsWindow, rowOf } from './record-address-helpers';
import { forgetPayments, insertPayment } from './redsys-payments';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer } from './sale-helpers';
import { post } from './service-helpers';
import { A } from './stack';

const TAG = 'E2E RecC';
const stamp = (): string => Date.now().toString(36).toUpperCase();
/** The order number of this run's online payment: twelve digits, as Redsys writes them. */
const ORDER = `36${String(Date.now()).slice(-10)}`;

allowsTheClipboard();

test.afterAll(() => {
  cleanSales();
  cleanInventory();
  restoreDrawer();
  forgetPayments([ORDER]);
  psql(
    [
      `delete from sale_department where name like '${TAG}%'`,
      `delete from sale_quicknote where text like '${TAG}%'`,
      `delete from combo_combo where name like '${TAG}%'`,
    ].join('; '),
  );
});

test('SALE-F35: a section opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/sale/departments');
  const name = `${TAG} ${stamp()}`;
  const section = await post<{ id: string }>(context, '/sale/departments', { name, tax_category_key: 'product.generic' });
  const window = modal('sale-department-form');
  await opensInItsWindow(page, context, {
    list: `${A}/sale/departments?search=${encodeURIComponent(name)}`,
    id: section.id,
    row: rowOf('sale-departments', section.id),
    window,
    shows: (tab) => holds(window(tab), 'sale-department-form-name', name),
    copy: 'sale-department-form-copy-link',
    close: 'sale-department-form-close',
    shot: 'section',
  });
});

test('SALE-F36: a quick note opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/sale/quick-notes');
  const text = `${TAG} ${stamp()}`;
  const note = await post<{ id: string }>(context, '/sale/quick_notes', { text });
  const window = modal('sale-quick-note-form');
  await opensInItsWindow(page, context, {
    list: `${A}/sale/quick-notes?search=${encodeURIComponent(text)}`,
    id: note.id,
    row: rowOf('sale-quick-notes', note.id),
    window,
    shows: (tab) => holds(window(tab), 'sale-quick-note-form-text', text),
    copy: 'sale-quick-note-form-copy-link',
    close: 'sale-quick-note-form-close',
    shot: 'quick-note',
  });
});

test("SALE-F29: a sale's document opens in a window at its own address, comes back on a reload and from its link, and Back closes it", async ({ page, context }) => {
  // Its ticket takes a number of Invoicing's: the cleanup gives it back.
  snapshotSeries();
  await login(page, A, '/sale/sales');
  // Cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(context);
  const sku = `E2E-RECC-${stamp()}`;
  await createProduct(context, { name: `${TAG} Shirt`, sku, price: 1210, tax_category_key: 'product.generic' });
  const sale = await chargeByApi(context, { lines: [{ product: sku }], payments: [{ method: 'cash', tendered: 2000 }] });
  const window = modal('sale-document-modal');
  await opensInItsWindow(page, context, {
    list: `${A}/sale/sales?search=${encodeURIComponent(sale.number)}`,
    id: sale.id,
    row: rowOf('sales-table', sale.id),
    window,
    shows: (tab) => expect(window(tab).locator('.sale-receipt')).toBeVisible(),
    copy: 'sale-document-copy-link',
    close: 'sale-document-close',
    shot: 'sale-document',
  });
});

test('REDSYS-F08: an online payment opens in a window at its own address, comes back on a reload and from its link, and Back closes it', async ({ page, context }) => {
  await login(page, A, '/redsys/payments');
  const id = insertPayment(ORDER, 'paid', false);
  const window = modal('redsys-payment-detail');
  await opensInItsWindow(page, context, {
    list: `${A}/redsys/payments?search=${ORDER}`,
    id,
    row: rowOf('redsys-payments', id),
    window,
    shows: (tab) => expect(window(tab).locator('[data-testid=redsys-payment-order]')).toContainText(ORDER),
    copy: 'redsys-payment-detail-copy-link',
    close: 'redsys-payment-detail-close',
    shot: 'online-payment',
  });
});

test("COMBO-F05: a menu's page copies its own link from its top bar, and the link opens it in a new tab", async ({ page, context }) => {
  await login(page, A, '/combo/menus');
  const name = `${TAG} ${stamp()}`;
  const menu = await post<{ id: string }>(context, '/combo/combos', { name, price: 1350, tax_category_key: 'restaurant.food' });
  const builder = (tab: typeof page) => shown(tab).locator('[data-testid=combo-builder-name]');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await page.goto(`${A}/combo/menus?search=${encodeURIComponent(name)}`);
    await rowOf('combo-menus', menu.id)(page).click();
    await expect(page).toHaveURL(new RegExp(`/combo/menus/${menu.id}$`));
    await expect(builder(page)).toHaveText(name);
    await capture(page, `RECORD-ADDRESS-menu-${size.label}`);
    await copiesItsLink(page, 'combo-builder-copy-link');

    const shared = await newTab(context, page.url(), size);
    await expect(builder(shared)).toHaveText(name);
    await shared.close();
  }
});
