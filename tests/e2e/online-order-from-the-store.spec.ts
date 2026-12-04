// Online orders from the store to its first orders, in Spanish: a restaurant signed up on erplora.com with its template,
// which leaves the app off, finds it in «Añadir apps», turns it on, reads its help and prints its tables' QR codes. Three
// customers without a session order from their phones: at a table with its QR, for pickup and for delivery; each order
// waits in Pedidos, the staff accepts it and its phone sees it accepted by itself. The business is the run's own.
// flow: BASE-F18 ONLINE_ORDER-F01 ONLINE_ORDER-F02 ONLINE_ORDER-F04 ONLINE_ORDER-F05 ONLINE_ORDER-F06 ONLINE_ORDER-F09
// flow: ONLINE_ORDER-F10 ONLINE_ORDER-F11 ONLINE_ORDER-F12 ONLINE_ORDER-F13 ONLINE_ORDER-F14 ONLINE_ORDER-F15 ONLINE_ORDER-F16
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { flipApp } from './apps-switch-helpers';
import { api, APP_SET_UP_MS, appRow, login, shown, testid } from './helpers';
import {
  addDishAndOpenTheOrder,
  deliverTo,
  fillDelivery,
  openTodayForPickup,
  printedQr,
  sendPickup,
  sentAs,
  standInForThePrintDialog,
} from './online-order-helpers';
import { businessOnSaas, type SaasOwner, signUpOnSaas } from './saas-owner';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';
import { STACK } from './stack';
import { dismissToasts, toastSaying } from './toast-helpers';
import { menuApps } from './topbar';

const LIST = 'online-order-orders';
/** A drink of the restaurant's template: it goes into an order without choosing anything. */
const DRINK = 'Agua mineral';
const ZONE = { name: 'Centro', postal_codes: ['28001'], min_order: 0, delivery_fee: 250 };
/** The page reads a pending order again every 10 seconds: one read, with room. */
const BY_ITSELF = { timeout: 25_000 };

interface App {
  id: string;
  state: string;
}

test.use({ actionTimeout: 30_000 });
test.describe.configure({ mode: 'serial' });

let owner: SaasOwner;
let origin = '';
let order = '';
let drink = '';

async function ok<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  const answer = await api<T>(owner.context, origin, method, path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBeLessThan(300);
  return answer.data;
}

/** The state of `app` in the business, as Apps lists it. */
async function stateOf(app: string): Promise<string | undefined> {
  return (await ok<{ apps: App[] }>('GET', '/apps')).apps.find((row) => row.id === app)?.state;
}

/** A customer's phone, without a session and in Spanish, on the page `path` of the business. */
async function phoneOn(browser: Browser, path: string): Promise<Page> {
  const phone = await (await browser.newContext({ locale: 'es-ES', viewport: THREE_SIZES[0] })).newPage();
  await phone.goto(`${origin}${path}`);
  await expect(shown(phone).locator(`[data-testid=oo-menu-dish-${drink}]`)).toBeVisible();
  return phone;
}

/** The one order waiting in Pedidos, which `says` what it is: accepted, and its phone sees it by itself. */
async function accepted(phone: Page, says: RegExp): Promise<void> {
  const sent: Locator = await sentAs(phone, 'pending');
  await owner.page.goto(`${origin}/online_order/orders`);
  const row = shown(owner.page).locator(`[data-testid=${LIST}-row]`);
  await expect(row).toHaveCount(1);
  await expect(row).toContainText(says);
  await rowAction(owner.page, LIST, (await row.getAttribute('data-id'))!, 'accept');
  await expect(row).toHaveCount(0);
  await expect(sent).toHaveAttribute('data-status', 'accepted', BY_ITSELF);
  await phone.context().close();
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(240_000);
  owner = await signUpOnSaas(browser, 'online-order-store');
  const business = await businessOnSaas(owner, { name: `Casa Lola ${Date.now().toString(36)}`, country: 'ES' });
  origin = STACK.hub(business.slug);
  order = `/p/${business.slug}/order`;
  await login(owner.page, origin, '/', owner.credentials);
  await owner.context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(origin).hostname, path: '/' }]);
  await ok('POST', '/settings/data/blueprints/import', { template: 'restaurant.es' });
  await expect.poll(() => stateOf('table'), { timeout: APP_SET_UP_MS }).toBe('on');
  // The template's apps fill Free's limit: the business makes room with one it does not use.
  await ok('POST', '/apps/disable', { app: 'task' });
  const listed = await ok<{ rows: { id: string; name: string }[] }>('GET', '/inventory/products?limit=100&offset=0');
  drink = listed.rows.find((row) => row.name.startsWith(DRINK))?.id ?? '';
  expect(drink, listed.rows.map((row) => row.name).join(', ')).not.toBe('');
  await standInForThePrintDialog(owner.context);
});

test.afterAll(async () => {
  await owner?.context.close();
});

test('BASE-F18, ONLINE_ORDER-F01, F02: a restaurant finds it in «Añadir apps», turns it on and prints its tables’ QR codes', async () => {
  const { page } = owner;
  expect(await stateOf('online_order')).toBe('off');
  await page.goto(`${origin}/apps#all`);
  await testid(page, 'apps-search').locator('input').fill('Pedidos online');
  const row = appRow(page, 'online_order');
  await expect(row.locator('[data-testid="apps-state"]')).toHaveText('Desactivada');
  await capturedAtEachSize(page, 'ONLINE-ORDER-STORE-APPS', 'apps-row');
  await flipApp(page, 'online_order');
  await expect(toastSaying(page, 'Pedidos online está activada.')).toBeVisible();
  await expect(row.locator('[data-testid="apps-state"]')).toHaveText('Activa');
  await expect.poll(() => menuApps(page)).toContain('Pedidos online');

  await page.goto(`${origin}/online_order/qr-codes`);
  await testid(page, 'online-order-qr-generate-missing').click();
  await expect(testid(page, 'online-order-qr-missing')).toHaveCount(0);
  await testid(page, 'online-order-qr-print').click();
  await expect.poll(async () => (await printedQr(page)).count).toBe(1);
  const { cards } = await printedQr(page);
  expect(cards.length).toBeGreaterThan(0);
  expect(cards.every((card) => card.drawn && card.words.startsWith('Escanea para pedir Mesa'))).toBe(true);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

  await dismissToasts(page);
  await page.getByTestId('help-button').click();
  const help = page.locator('[data-testid="help-content"]');
  await expect(help).toContainText('Pedidos online es para el restaurante o el bar');
  for (const size of THREE_SIZES) {
    const label = `${size.width}x${size.height}`;
    await page.setViewportSize(size);
    await capturedFitting(page, `ONLINE-ORDER-STORE-HELP-${label}`, label);
  }
  await page.getByTestId('help-close').click();
});

test('ONLINE_ORDER-F04, F05, F06: a customer orders with the table’s QR and the staff accepts it', async ({ browser }) => {
  const codes = await ok<{ rows: { code: string | null; number: string }[] }>('GET', '/online_order/qr_codes?limit=1');
  const phone = await phoneOn(browser, `${order}/${codes.rows[0].code}`);
  await addDishAndOpenTheOrder(phone, drink);
  await phone.locator('[data-testid=oo-order-sheet-submit]').last().click();
  await accepted(phone, new RegExp(`Mesa ${codes.rows[0].number}`));
});

test('ONLINE_ORDER-F09 to F16: a customer orders for pickup, another for delivery, and the staff accepts both', async ({ browser }) => {
  const { later: time } = await openTodayForPickup(owner.context, 'Abierto', origin);
  test.skip(!time, 'Less than half an hour of today is left on the business’s clock.');
  await deliverTo(owner.context, ZONE, origin);

  const pickup = await phoneOn(browser, order);
  await sendPickup(pickup, await addDishAndOpenTheOrder(pickup, drink), 'Ana García', time);
  await accepted(pickup, /Para recoger · .*Ana García/s);

  const delivery = await phoneOn(browser, order);
  const sheet = await addDishAndOpenTheOrder(delivery, drink);
  await fillDelivery(delivery, sheet, { name: 'Bea Ruiz', address: 'Calle Mayor 3, 2.º B', postalCode: '28001', time });
  await expect(sheet.locator('[data-testid=oo-order-delivery]')).toContainText('2,50');
  await delivery.locator('[data-testid=oo-order-sheet-submit]').last().click();
  await accepted(delivery, /A domicilio · .*Bea Ruiz · \+34600222333 · Calle Mayor 3, 2\.º B · 28001/s);
});
