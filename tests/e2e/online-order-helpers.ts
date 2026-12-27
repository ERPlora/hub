// What the specs of Online orders do alike: the owner of `a` with the app on and a zone of the run's own, the code a
// table's QR carries, the order a customer's phone sends from the table's page, the run's tables, a day open for pickup
// and the pickup or delivery order a phone sends, «Your check» captured at each size, and the orders and codes of a
// table and what the run made forgotten after it.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { buttonsOut } from './button-out';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { capture } from './captures';
import { cardDeletes } from './customer-helpers';
import { pickTime } from './date-time-fields';
import { createProduct } from './inventory-helpers';
import { relayPass } from './outbox-relay';
import { addToTill, drawerOff, restoreDrawer, tillReady } from './sale-helpers';
import { capturedFitting, THREE_SIZES } from './screen';
import { forgetCounts } from './throttle-counts';

/** What the table's page shows on its own: it reads the check and a pending order again every 10 seconds. One read,
 *  with room. */
export const BY_ITSELF = { timeout: 25_000 };

/** What the order's sheet says when the answer to «Send order» never arrived. */
export const UNCONFIRMED = 'We couldn’t confirm whether your order was sent. Sending it again won’t send it twice.';

/** The owner of `a` signed in on a desk, with Online orders on (recorded in `turnedOn`) and the run's zone `zone`. */
export async function ownerWithOnlineOrders(browser: Browser, zone: string, turnedOn: string[]) {
  const owner = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await owner.newPage();
  await login(page, A, '/');
  await turnOnMissing(owner, A, ['online_order'], turnedOn);
  const made = await api<{ id: string }>(owner, A, 'POST', '/table/zones', { name: zone });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  return { owner, page, zoneId: made.data.id };
}

/** A new code for the table's QR (its first, or one that replaces the printed one). */
export async function newTableCode(owner: BrowserContext, tableId: string): Promise<string> {
  const made = await api<{ code: string }>(owner, A, 'POST', '/online_order/qr_codes/regenerate', { id: tableId });
  expect(made.status, JSON.stringify(made.data)).toBe(200);
  return made.data.code;
}

interface Line {
  product_id: string;
  quantity: number;
}

/** What `phone`, on a page of `a`, asks the business's public door: the request the page's script makes, with its CSRF
 *  token. */
export async function publicCall<T>(phone: Page, operation: string, body: Record<string, unknown>) {
  const answered = await phone.evaluate(async ({ operation, body }) => {
    const token = document.cookie.split('; ').find((one) => one.startsWith('csrftoken='))?.slice('csrftoken='.length);
    const answer = await fetch(`/p/a/api/${operation}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token ?? '' },
      body: JSON.stringify(body),
    });
    return { status: answer.status, body: await answer.json() };
  }, { operation, body });
  return answered as { status: number; body: T };
}

/** What `phone`, on a page of `a` that shows the dish of `line`, sends through the business's public door: the request
 *  «Send order» makes. */
async function publicSend(phone: Page, line: Line, body: Record<string, unknown>) {
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${line.product_id}]`)).toBeVisible();
  const sent = await publicCall<{ id: string; status: string; total: number }>(
    phone, 'online_order.public.send', { ...body, lines: [line] },
  );
  expect(sent.status, JSON.stringify(sent.body)).toBe(200);
  return sent.body;
}

/** What a customer's phone sends from the table's page the QR `code` opens. */
export async function sendFromTable(phone: Page, code: string, line: Line) {
  await phone.goto(`${A}/p/a/order/${code}`);
  return publicSend(phone, line, { code });
}

/** On the menu page `phone` shows, the dish `productId` added to the order as it comes and the order opened: the
 *  sheet of the order. */
export async function addDishAndOpenTheOrder(phone: Page, productId: string): Promise<Locator> {
  await shown(phone).locator(`[data-testid=oo-menu-dish-${productId}]`).click();
  // The dish's card and the order are sheets over the page.
  await phone.locator('[data-testid=oo-menu-sheet-submit]').last().click();
  await phone.locator('[data-testid=oo-order-view]').click();
  return phone.locator('[data-testid=oo-order-sheet]').last();
}

/** The orders the table's QR sent and its code, gone. */
export function forgetOnlineOrdersOf(tableId: string): void {
  const orders = `select id from online_order_order where table_id = '${tableId}'`;
  psql(`delete from online_order_orderline where order_id in (${orders})`);
  psql(`delete from online_order_order where table_id = '${tableId}'`);
  psql(`delete from online_order_tablecode where table_id = '${tableId}'`);
}

/** A table numbered `number` in the zone `zoneId`, made by the owner: its id. */
export async function newTable(owner: BrowserContext, zoneId: string, number: string): Promise<string> {
  const made = await api<{ id: string }>(owner, A, 'POST', '/table/tables', { zone_id: zoneId, number });
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  return made.data.id;
}

/** What a run made gone: each table's open check voided by the owner (it has dishes, so through the manager's door)
 *  and its table freed as Tables does when the relay hands it the void, the orders and code of its QR forgotten and the
 *  table deleted; then the run's dish and zone, if it made them. */
export async function forgetTheRun(owner: BrowserContext, made: { tables: string[]; productId: string; zoneId: string }) {
  for (const tableId of made.tables) {
    const open = psql(`select order_id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
    if (open) expect((await api(owner, A, 'POST', '/sale/orders/void_ordered', { order_id: open })).status).toBe(200);
  }
  relayPass();
  for (const tableId of made.tables) {
    forgetOnlineOrdersOf(tableId);
    expect((await api(owner, A, 'POST', '/table/tables/delete', { id: tableId })).status).toBe(200);
  }
  if (made.productId) await api(owner, A, 'POST', '/inventory/products/delete', { id: made.productId });
  if (made.zoneId) expect((await api(owner, A, 'POST', '/table/zones/delete', { id: made.zoneId })).status).toBe(200);
}

/** Online orders off again if the run turned it on, and the run's browsers closed. */
export async function letOnlineOrdersGo(owner: BrowserContext, turnedOn: string[], ...others: BrowserContext[]) {
  await turnOffTurnedOn(owner, A, turnedOn);
  for (const other of others) await other.close();
  await owner.close();
}

/** What a spec whose phone orders from a table starts from: the owner of `a` with Online orders and Kitchen on and the
 *  drawer off, the run's zone and dish, and a phone without a session; `run` lists what it made, for `endPhoneRun`. */
export async function startPhoneRun(browser: Browser, zone: string, dish: { name: string; sku: string; price: number }) {
  const run = { tables: [] as string[], turnedOn: [] as string[], zoneId: '', productId: '', tillCheck: '' };
  const { owner, page, zoneId } = await ownerWithOnlineOrders(browser, zone, run.turnedOn);
  run.zoneId = zoneId;
  await turnOnMissing(owner, A, ['kitchen'], run.turnedOn);
  await drawerOff(owner);
  run.productId = (await createProduct(owner, dish)).id;
  const visitor = await browser.newContext({ viewport: THREE_SIZES[0] });
  return { owner, page, visitor, phone: await visitor.newPage(), run };
}

export type PhoneRun = Awaited<ReturnType<typeof startPhoneRun>>;

/** What `startPhoneRun` made, gone (the till's check `chooseTableOnTheTill` opened, voided), and what it turned on, off
 *  again. */
export async function endPhoneRun({ owner, visitor, run }: PhoneRun): Promise<void> {
  try {
    if (run.tillCheck) await api(owner, A, 'POST', '/sale/orders/void_ordered', { order_id: run.tillCheck });
    await forgetTheRun(owner, run);
  } finally {
    restoreDrawer();
    await letOnlineOrdersGo(owner, run.turnedOn, visitor);
  }
}

/** The sizes a till is seen at, the desk first. */
export const TILL_SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

/** `page` at each of the till's sizes, once `ready` holds there, kept with the test's results as
 *  `<name>-<width>x<height>`; back at the desk after. */
export async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of TILL_SIZES) {
    await page.setViewportSize(size);
    await ready();
    const body = await capture(page, `${name}-${size.width}x${size.height}`);
    await test.info().attach(`${name}-${size.width}x${size.height}`, { body, contentType: 'image/png' });
  }
  await page.setViewportSize(TILL_SIZES[0]);
}

/** The till on the owner's page with a check of the run's dish `sku` on screen and «Choose table» open, searched for the
 *  run's table `table`: that table's tile. The check is the run's, for `endPhoneRun`. */
export async function chooseTableOnTheTill(started: PhoneRun, sku: string, table: { id: string; number: string }) {
  const { page, run } = started;
  await page.setViewportSize(TILL_SIZES[0]);
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addToTill(page, { id: run.productId, sku });
  run.tillCheck = (await page.evaluate(() => localStorage.getItem('erplora.sale.pos.currentCheck'))) ?? '';
  await shown(page).locator('[data-testid=pos-table-trigger]').click();
  const sheet = page.locator('ion-modal[data-testid=pos-table]');
  await sheet.locator('ion-searchbar input').fill(table.number);
  return sheet.locator(`[data-testid=pos-table-tile-${table.id}]`);
}

/** A table numbered `number` in the run's zone, listed in what the run made: its id. */
export async function runTable({ owner, run }: PhoneRun, number: string): Promise<string> {
  const id = await newTable(owner, run.zoneId, number);
  run.tables.push(id);
  return id;
}

/** The orders ahead `a` has counted from this machine, forgotten: ten in ten minutes close the door, and the specs before
 *  this one ordered from the same address. */
function forgetOrdersAhead(): void {
  forgetCounts('online_order:send:a', 'online_order:send:a:pickup:127.0.0.1');
}

/** Today open all day for the pickup run `name` (a special day of Schedules, `openToday` to undo it) with orders ahead
 *  for pickup on, and `later`: half an hour from now on the business's clock, on the picker's five minutes, or empty
 *  past the day's end. */
export async function openTodayForPickup(
  owner: BrowserContext,
  name: string,
  origin = A,
): Promise<{ openToday: string; later: string }> {
  const clock = await api<{ today: string; current_time: string }>(owner, origin, 'GET', '/schedule/is_open');
  expect(clock.status, JSON.stringify(clock.data)).toBe(200);
  const [hours, minutes] = clock.data.current_time.split(':').map(Number);
  const at = Math.ceil((hours * 60 + minutes + 30) / 5) * 5;
  const later = at < 24 * 60 ? `${String(Math.floor(at / 60)).padStart(2, '0')}:${String(at % 60).padStart(2, '0')}` : '';
  const open = await api<{ id: string }>(owner, origin, 'POST', '/schedule/special_days', {
    date: clock.data.today,
    name,
    is_closed: false,
    intervals: [{ open_time: '00:00', close_time: '00:00' }],
  });
  expect(open.status, JSON.stringify(open.data)).toBe(201);
  await pickupOrders(owner, true, origin);
  if (origin === A) forgetOrdersAhead();
  return { openToday: open.data.id, later };
}

/** The pickup orders of the cards named `name` gone with their cards, and the day `openToday` opened and orders ahead
 *  for pickup, undone. */
export async function forgetThePickups(owner: BrowserContext, name: string, openToday: string): Promise<void> {
  const cards = `select id from customer_customer where name = '${name}'`;
  const orders = `select id from online_order_order where customer_id in (${cards})`;
  psql(`delete from online_order_orderline where order_id in (${orders}); delete from online_order_order where id in (${orders})`);
  psql(cardDeletes(cards).join('; '));
  if (openToday) await api(owner, A, 'POST', '/schedule/special_days/delete', { id: openToday });
  await pickupOrders(owner, false);
}

/** On the order's sheet, the pickup by `name` with a phone at `time`, and «Send order» pressed. */
export async function sendPickup(phone: Page, sheet: Locator, name: string, time: string): Promise<void> {
  await sheet.locator('[data-testid=oo-pickup-name] input').fill(name);
  await sheet.locator('[data-testid=oo-pickup-phone] input').fill('600 111 222');
  await pickTime(phone, sheet.locator('[data-testid=oo-pickup-time]'), time);
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
}

/** On the order's sheet, delivery picked and filled in: who it is for, where it goes and, unless empty, its time today. */
export async function fillDelivery(
  phone: Page,
  sheet: Locator,
  to: { name: string; address: string; postalCode: string; time: string },
): Promise<void> {
  await sheet.locator('[data-testid=oo-ahead-way-delivery]').click();
  await sheet.locator('[data-testid=oo-pickup-name] input').fill(to.name);
  await sheet.locator('[data-testid=oo-pickup-phone] input').fill('600 222 333');
  await sheet.locator('[data-testid=oo-delivery-address] input').fill(to.address);
  await sheet.locator('[data-testid=oo-delivery-postal-code] input').fill(to.postalCode);
  if (to.time) await pickTime(phone, sheet.locator('[data-testid=oo-pickup-time]'), to.time);
}

/** The run's one order sent from the phone, under «Your orders», once it shows `status`. */
export async function sentAs(phone: Page, status: string): Promise<Locator> {
  const sent = shown(phone).locator('[data-testid^=oo-sent-order-]');
  await expect(sent).toHaveAttribute('data-status', status);
  return sent;
}

/** Each QR card of a page: its words and whether its QR is a drawn image. */
export interface QrCardSeen {
  words: string;
  drawn: boolean;
}

/** The window of a screen's QR cards (`QrCardsWindow`), the tables' unless its `testid` says another, the page the server
 *  sent into its frame and its buttons; `part` finds one a screen added (`-png`, `-copy`). */
export function qrWindow(page: Page, testid = 'online-order-qr-window') {
  const modal = page.locator(`[data-testid=${testid}-modal]`);
  const frame = `[data-testid=${testid}-page-frame]`;
  const part = (name: string) => modal.locator(`[data-testid=${testid}-${name}]`);
  return {
    modal,
    part,
    sheet: modal.frameLocator(frame).locator('.qr-sheet'),
    download: part('download'),
    print: part('print'),
    ticket: part('ticket'),
    /** Where the frame of the page sits, and where the window's paper does. */
    boxes: async () => ({ frame: await modal.locator(frame).boundingBox(), paper: await modal.locator('ion-content').boundingBox() }),
    close: part('close'),
    /** Each card of the page: its words and whether its QR is drawn inside the page. */
    cards: (): Promise<QrCardSeen[]> =>
      modal
        .frameLocator(frame)
        .locator('.qr-card')
        .evaluateAll((cards) =>
          cards.map((card) => ({
            words: [...card.querySelectorAll('p')].map((line) => (line.textContent ?? '').trim()).join(' '),
            drawn: (card.querySelector('img')?.getAttribute('src') ?? '').startsWith('data:image/png;base64,'),
          })),
        ),
    /** From now on, counts the prints of the page the window holds instead of opening the print dialog. */
    countPrints: async (): Promise<() => Promise<number>> => {
      await modal.locator(frame).evaluate((element: HTMLIFrameElement) => {
        const state = window as unknown as { qrPrints: number };
        state.qrPrints = 0;
        if (element.contentWindow) element.contentWindow.print = () => (state.qrPrints += 1);
      });
      return () => page.evaluate(() => (window as unknown as { qrPrints: number }).qrPrints);
    },
  };
}

/** The QR window `qr` on view at each of the three sizes, its card drawn, nothing past the right edge and every button
 *  inside its row, captured as `<name>-<W>x<H>`; then back at the desk. */
export async function qrWindowAtEachSize(page: Page, qr: ReturnType<typeof qrWindow>, name: string): Promise<void> {
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await expect(qr.sheet).toBeVisible();
    await capturedFitting(page, `${name}-${label}`, label);
    expect(await buttonsOut(page, 'ion-modal.show-modal'), `buttons out of the window at ${label}`).toEqual([]);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** Orders ahead for pickup turned on or off in `a` (or at `origin`), saved in the settings as the owner does (ONLINE_ORDER-F12). */
export async function pickupOrders(owner: BrowserContext, on: boolean, origin = A): Promise<void> {
  const saved = await api(owner, origin, 'POST', '/online_order/settings', { pickup_orders: on });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** Orders ahead for delivery turned on or off in `a` (or at `origin`), saved in the settings as the owner does (ONLINE_ORDER-F13). */
export async function deliveryOrders(owner: BrowserContext, on: boolean, origin = A): Promise<void> {
  const saved = await api(owner, origin, 'POST', '/online_order/settings', { delivery_orders: on });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** Delivery turned on in `a` (or at `origin`) with the run's own `zone`; the zone's id, for `stopDelivering`. */
export async function deliverTo(
  owner: BrowserContext,
  zone: { name: string; postal_codes: string[]; min_order: number; delivery_fee: number },
  origin = A,
): Promise<string> {
  await deliveryOrders(owner, true, origin);
  const made = await api<{ id: string }>(owner, origin, 'POST', '/online_order/delivery_zones', zone);
  expect(made.status, JSON.stringify(made.data)).toBe(201);
  return made.data.id;
}

/** The run's zone deleted, if it was made, and delivery turned off in `a` again. */
export async function stopDelivering(owner: BrowserContext, zoneId: string): Promise<void> {
  if (zoneId) await api(owner, A, 'POST', '/online_order/delivery_zones/delete', { id: zoneId });
  await deliveryOrders(owner, false);
}

/** A phone run that orders ahead: its own dish, sold at `price`, today open all day with pickup and delivery on, and a
 *  zone of its own that delivers to `postalCode` for €2.50. `label` names what it makes, and `later` is `openTodayForPickup`'s. */
export async function startAheadRun(browser: Browser, stamp: string, label: string, price: number, postalCode: string) {
  const dish = { name: `e2e Bravas ${stamp}`, sku: `E2E-${label.toUpperCase()}-${stamp}`, price };
  const phone = await startPhoneRun(browser, `e2e ${label} ${stamp}`, dish);
  const { openToday, later } = await openTodayForPickup(phone.owner, `e2e Abierto ${stamp}`);
  const zone = { name: `e2e Centro ${stamp}`, postal_codes: [postalCode], min_order: 0, delivery_fee: 250 };
  return { ...phone, openToday, later, deliveryZone: await deliverTo(phone.owner, zone) };
}

export type AheadRun = Awaited<ReturnType<typeof startAheadRun>>;

/** What `startAheadRun` made, gone, with the orders ahead of the cards named `names` and those cards. */
export async function endAheadRun(started: AheadRun, names: string[]): Promise<void> {
  try {
    for (const name of names) await forgetThePickups(started.owner, name, '');
    await api(started.owner, A, 'POST', '/schedule/special_days/delete', { id: started.openToday });
    await stopDelivering(started.owner, started.deliveryZone);
  } finally {
    await endPhoneRun(started);
  }
}

/** What a customer's phone sends for delivery from the order-ahead page of `a` (while pickup is on, the page shows the
 *  menu): `line` to `delivery` (name, phone, address, postal code and time). */
export async function sendDelivery(phone: Page, line: Line, delivery: Record<string, string>) {
  await phone.goto(`${A}/p/a/order`);
  return publicSend(phone, line, { delivery });
}

/** «Your check» open on the table's page `phone` shows, captured fitting at each of the three sizes as
 *  `<name>-<width>x<height>`. */
export async function yourCheckAtEachSize(phone: Page, name: string): Promise<void> {
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await phone.setViewportSize(size);
    await expect(phone.locator('[data-testid=oo-check-total]')).toBeVisible();
    await capturedFitting(phone, `${name}-${label}`, label);
  }
}
