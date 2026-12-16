// flow: ONLINE_ORDER-F10 — an order ahead comes in while Orders is open on a tablet: its row comes first and, a moment
// later, the card of the new notice («1 pedido por aceptar») under the bar at the right, where the first row keeps
// «Aceptar» and «Rechazar». A finger on «Aceptar» while the card is on screen accepts the order, and the card goes to
// the bell by itself. Seen on the QA's tablet held sideways and upright: the tap landed on the card, the order stayed
// waiting, and the touched card held still until closed with its «×». The business is open all day today for the run
// (a special day of Schedules), undone after it; the checks the orders open are voided, and the orders and their cards
// removed.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { actionBell, arrivalCard } from './action-center';
import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { login } from './login';
import { addDishAndOpenTheOrder, forgetThePickups, openTodayForPickup, sendPickup, sentAs } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { shown } from './page-on-view';
import { psql } from './psql';
import { drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const RUN = stamp();
const LIST = 'online-order-orders';
/** The QA's tablet, held sideways and upright. */
const SIZES = [
  { label: '1280x800', width: 1280, height: 800 },
  { label: '800x1241', width: 800, height: 1241 },
] as const;
/** The card goes to the bell 4 s after it comes: room for that and for the machine. */
const BY_ITSELF = { timeout: 10_000 };

let owner: BrowserContext;
let page: Page;
const turnedOn: string[] = [];
const names: string[] = [];
const checks: string[] = [];
let productId = '';
let openToday = '';
let later = '';

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  owner = await browser.newContext({ baseURL: A, viewport: SIZES[0], locale: 'es-ES', hasTouch: true });
  page = await owner.newPage();
  await login(page, A, '/');
  await owner.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await turnOnMissing(owner, A, ['online_order', 'kitchen'], turnedOn);
  await drawerOff(owner);
  productId = (await createProduct(owner, { name: `e2e Bravas ${RUN}`, sku: `E2E-ARRIVAL-${RUN}`, price: 750 })).id;
  ({ openToday, later } = await openTodayForPickup(owner, `e2e Abierto ${RUN}`));
});

test.afterAll(async () => {
  try {
    for (const checkId of checks) {
      expect((await api(owner, A, 'POST', '/sale/orders/void_ordered', { order_id: checkId })).status).toBe(200);
    }
    relayPass();
  } finally {
    try {
      for (const name of names) await forgetThePickups(owner, name, '');
      await api(owner, A, 'POST', '/schedule/special_days/delete', { id: openToday });
      await api(owner, A, 'POST', '/inventory/products/delete', { id: productId });
    } finally {
      restoreDrawer();
      await turnOffTurnedOn(owner, A, turnedOn);
      await owner.close();
    }
  }
});

/** Orders open with no order waiting and the bell loaded, so that the next order comes as a card. */
async function ordersOpenAndEmpty(): Promise<void> {
  await page.goto(`${A}/online_order/orders`);
  await expect(shown(page).locator(`[data-testid=${LIST}-empty]`)).toBeVisible();
  await expect(actionBell(page).locator('.action-bell__name')).not.toHaveText(/cargando/i);
}

/** A customer without a session orders `name`'s pickup from the business's order-ahead page on their phone: the id of
 *  the order, waiting. */
async function orderedAhead(browser: Browser, name: string): Promise<string> {
  const visitor = await browser.newContext({ viewport: THREE_SIZES[2] });
  try {
    const phone = await visitor.newPage();
    await phone.goto(`${A}/p/a/order`);
    await sendPickup(phone, await addDishAndOpenTheOrder(phone, productId), name, later);
    await sentAs(phone, 'pending');
  } finally {
    await visitor.close();
  }
  const waiting = () =>
    psql(`select id from online_order_order where status = 'pending' and id in (select order_id from online_order_orderline where product_id = '${productId}')`);
  await expect.poll(waiting, { message: `${name}'s order, waiting` }).not.toBe('');
  return waiting();
}

/** Once `card` stands still: its entrance over, it keeps the same box on two reads in a row. */
async function standing(card: Locator): Promise<void> {
  let before = '';
  await expect
    .poll(async () => {
      const now = JSON.stringify(await card.boundingBox());
      const same = now === before;
      before = now;
      return same;
    }, { intervals: [100] })
    .toBe(true);
}

/** The screen with `card` on it, captured as `name`: held still by the focus on it, as a keyboard holds it, then let go. */
async function capturedWith(card: Locator, name: string): Promise<void> {
  const body = card.locator('.action-arrival__body');
  await body.focus();
  await capture(page, name);
  await body.blur();
}

for (const size of SIZES) {
  test(`ONLINE_ORDER-F10 on a tablet at ${size.label}: «Aceptar» tapped while the card of the new order is on screen accepts it, and the card goes by itself`, async ({ browser }) => {
    test.skip(!later, 'Less than half an hour of today is left on the business’s clock.');
    const name = `e2e Ana ${size.label} ${RUN}`;
    names.push(name);
    await page.setViewportSize(size);
    await ordersOpenAndEmpty();

    const orderId = await orderedAhead(browser, name);

    await expect(shown(page).locator(`[data-testid=${LIST}-row]`).first()).toHaveAttribute('data-id', orderId);
    const card = arrivalCard(page);
    await expect(card).toContainText('1 pedido por aceptar');
    await standing(card);
    const accept = shown(page).locator(`[data-testid=${LIST}-row-${orderId}-accept]`);
    const [box, cardBox] = [(await accept.boundingBox())!, (await card.boundingBox())!];
    test.info().annotations.push({ type: `${size.label}: the card and «Aceptar»`, description: JSON.stringify({ card: cardBox, accept: box }) });
    await capturedWith(card, `ONLINE-ORDER-ARRIVAL-OVER-ACCEPT-${size.label}`);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

    await expect.poll(() => psql(`select status from online_order_order where id = '${orderId}'`), BY_ITSELF).toBe('accepted');
    // The phone is the same for every order of the run, so they share one customer's card, and its name titles the check.
    const customer = psql(`select name from customer_customer where id = (select customer_id from online_order_order where id = '${orderId}')`);
    const open = psql(`select id from sale_order where label like '${customer} ·%' and status = 'open'`).split('\n');
    checks.push(...open.filter((id) => id && !checks.includes(id)));
    await expect(card).toHaveCount(0, BY_ITSELF);
    await capture(page, `ONLINE-ORDER-ARRIVAL-ACCEPTED-${size.label}`);
  });
}
