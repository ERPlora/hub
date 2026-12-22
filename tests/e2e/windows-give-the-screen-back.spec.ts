// flow: SERVICE-F30, KITCHEN-F32, REDSYS-F08, TABLE-F24, SALE-F16, SALE-F19, SALE-F21, SALES_ORDER-F09
// While a window is up, Ionic hides the screen underneath from a screen reader (`aria-hidden` on the root outlet) and
// stops the page scrolling; closing the window gives both back. Seven windows that read live while open used to leave
// the page the moment they were told to close, before Ionic closed them, and the screen stayed hidden until a reload
// (hub#4017): «Vouchers with no customer», a kitchen ticket's detail, an online payment's detail, «Seat again», a sales
// order, and on the till «Who serves», «Choose table» and the pre-bill. Each one, opened and closed with its own button
// at 390, 834 and 1440, hides the screen while open and gives it back once closed.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { forgetPayments, insertPayment } from './redsys-payments';
import { checkWithDish, cleanRoom, cleanTill, dishForTheTill, openTillCart, stamp } from './sale-helpers';
import { cleanSalesOrders } from './sales-order-helpers';
import { post, rowAction } from './service-helpers';
import { A } from './stack';

const RUN = stamp();
const ZONE = `E2E Back ${RUN}`;
const ORDER = `37${String(Date.now()).slice(-10)}`;

let dish: Product;

test.beforeAll(async ({ browser }) => {
  dish = await dishForTheTill(browser, 'GIVEBACK', RUN);
});

test.afterAll(() => {
  try {
    forgetPayments([ORDER]);
    cleanRoom(ZONE);
    cleanSalesOrders();
  } finally {
    cleanTill();
  }
});

/** The screen under the windows: the root outlet, the element Ionic hides while a window is up. */
const screenOf = (page: Page): Locator => page.locator('ion-app').locator('ion-router-outlet, #ion-view-container-root').first();

interface Window {
  name: string;
  modal: (page: Page) => Locator;
  /** Opens the window on its screen, at the size the page has now. */
  open: (page: Page) => Promise<void>;
  close: string;
}

/** `window`, opened and closed with its own button at each of the three sizes: the screen is hidden while it is up
 *  and given back, and scrolls again, once it has closed. */
async function givesTheScreenBack(page: Page, window: Window): Promise<void> {
  for (const size of THREE_SIZES) {
    const at = `«${window.name}» at ${size.label}`;
    await page.setViewportSize(size);
    await window.open(page);
    const modal = window.modal(page);
    await expect(modal, at).toBeVisible();
    await expect(screenOf(page), `${at}: hidden while it is open`).toHaveAttribute('aria-hidden', 'true');
    await modal.locator(`[data-testid=${window.close}]`).click();
    await expect(modal, at).toBeHidden();
    await expect(screenOf(page), `${at}: given back once closed`).not.toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('body'), `${at}: the page scrolls again`).not.toHaveClass(/backdrop-no-scroll/);
  }
}

const modal = (testid: string) => (page: Page) => page.locator(`ion-modal[data-testid=${testid}]`);

/** A ticket sent to the kitchen, with the run's dish. */
async function ticketWithDish(context: BrowserContext, product: Product): Promise<{ id: string }> {
  const order = await post<{ id: string }>(context, '/sale/orders', { label: `E2E Back ${RUN}` }, 201);
  await post(context, '/sale/orders/add_line', { order_id: order.id, product_id: product.id, quantity: '1' }, 200);
  return post<{ id: string }>(context, '/kitchen/tickets/send', { order_id: order.id }, 201);
}

/** A check seated at the run's own table and parked: its table frees and it waits in Sessions to be seated again. */
async function parkedCheck(context: BrowserContext): Promise<{ id: string }> {
  const zone = await post<{ id: string }>(context, '/table/zones', { name: ZONE });
  const table = await post<{ id: string }>(context, '/table/tables', { zone_id: zone.id, number: '1', capacity: 4 });
  const check = await post<{ id: string }>(context, '/table/sessions/open', { table_id: table.id, guests_count: 2 });
  await post(context, '/table/sessions/park', { id: check.id }, 200);
  return check;
}

test('«Vouchers with no customer» gives the screen back once closed', async ({ page }) => {
  await login(page, A, '/service/packages');
  await givesTheScreenBack(page, {
    name: 'Vouchers with no customer',
    modal: modal('service-orphans'),
    open: (p) => shown(p).locator('[data-testid=service-packages-orphans-open]').click(),
    close: 'service-orphans-close',
  });
});

test('a kitchen ticket’s detail and an online payment’s give the screen back once closed', async ({ page, context }) => {
  await login(page, A, '/kitchen/tickets');
  const product = await createProduct(context, { name: `E2E Back Ticket ${RUN}`, sku: `E2E-BACKT-${RUN}`, price: 700, tax_category_key: 'restaurant.food' });
  const ticket = await ticketWithDish(context, product);
  await givesTheScreenBack(page, {
    name: 'ticket detail',
    modal: modal('kitchen-ticket-detail'),
    open: (p) => p.goto(`${A}/kitchen/tickets?open=${ticket.id}&modal=record`).then(() => undefined),
    close: 'kitchen-ticket-detail-close',
  });
  const payment = insertPayment(ORDER, 'paid', false);
  await givesTheScreenBack(page, {
    name: 'online payment',
    modal: modal('redsys-payment-detail'),
    open: (p) => p.goto(`${A}/redsys/payments?open=${payment}&modal=record`).then(() => undefined),
    close: 'redsys-payment-detail-close',
  });
});

test('«Seat again» gives the screen back once closed', async ({ page, context }) => {
  await login(page, A, '/table/sessions');
  const parked = await parkedCheck(context);
  await givesTheScreenBack(page, {
    name: 'Seat again',
    modal: modal('table-restore'),
    open: async (p) => {
      await shown(p).locator('[data-testid=table-sessions-segment-all]').click();
      await rowAction(p, 'table-sessions', parked.id, 'restore');
    },
    close: 'table-restore-close',
  });
});

test('a sales order gives the screen back once closed', async ({ page, context }) => {
  await login(page, A, '/sales_order/orders');
  await turnOn(context, A, 'sales_order');
  const customer = await post<{ id: string; name: string }>(context, '/customer/customers', { name: `e2e Back ${RUN}` });
  const order = await post<{ id: string }>(context, '/sales_order/orders', { customer_id: customer.id, lines: [{ product_id: dish.id, boxes: 1 }] });
  await givesTheScreenBack(page, {
    name: 'sales order',
    modal: modal('sales-order-view'),
    open: async (p) => {
      await p.goto(`${A}/sales_order/orders?search=${encodeURIComponent(customer.name)}`);
      await rowAction(p, 'sales-order-orders', order.id, 'view');
    },
    close: 'sales-order-view-close',
  });
});

test('the till’s «Who serves», «Choose table» and pre-bill give the screen back once closed', async ({ page, context }) => {
  await checkWithDish(page, context, 'en', dish);
  const fromTheCheck = (testid: string) => async (p: Page) => {
    await openTillCart(p);
    await shown(p).locator(`[data-testid=${testid}]`).click();
  };
  await givesTheScreenBack(page, { name: 'Who serves', modal: modal('pos-staff'), open: fromTheCheck('pos-staff-chip'), close: 'pos-staff-close' });
  await givesTheScreenBack(page, { name: 'Choose table', modal: modal('pos-table'), open: fromTheCheck('pos-table-trigger'), close: 'pos-table-close' });
  await givesTheScreenBack(page, { name: 'pre-bill', modal: modal('pos-prebill'), open: fromTheCheck('pos-prebill'), close: 'pos-prebill-close' });
});
