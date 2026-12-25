// A text written in several lines, with Enter, is read in those lines (hub#4420), in the three sizes of the fleet: the
// confirmation and the cancellation policy of a booking, on the page and on its link; «About us» and a product's
// description on the public website; the same description on the menu a table's QR opens and in its dish; the note of a
// sales order; the notes of a kitchen ticket and of its dish; and the note of a line on the receipt. `innerText` keeps a
// line break only where the screen draws one. What the file makes is deleted after it.
// flow: ONLINE_BOOKING-F01, ONLINE_BOOKING-F10, WEBSITE-F10, ONLINE_ORDER-F02, SALES_ORDER-F09, KITCHEN-F01, SALE-F29
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { aMonday } from './appointment-helpers';
import { turnOnMissing } from './app-commands';
import { openWhenFree } from './busy-page';
import { pickDay } from './date-time-fields';
import { createCategory, createProduct } from './inventory-helpers';
import { cleanTickets } from './kitchen-helpers';
import { signedInSpanish } from './login';
import { cast, keepTheBusiness } from './online-booking-helpers';
import { endPhoneRun, newTableCode, runTable, startPhoneRun } from './online-order-helpers';
import { FLEET_SIZES, horizontalOverflow, scrolledTo, shown } from './page-on-view';
import { chargeByApi, drawerOff, stamp } from './sale-helpers';
import { cleanUpTheReceiptsAfterAll, receiptWindow } from './sale-receipt';
import { cleanSalesOrders, hook, shopFor } from './sales-order-helpers';
import { ownerPage, post } from './service-helpers';
import { A } from './stack';
import { menuSpecDone, ownerOfTheSite, publishSite } from './website-helpers';

const TAG = 'E2E WL';
const RUN = stamp();
const WRITTEN = 'Entregar por la puerta de atrás\nPreguntar por Íñigo';
const DESCRIPTION = 'Pan de masa madre.\nTomate rallado.\nAceite de oliva.';

keepTheBusiness(TAG);
cleanUpTheReceiptsAfterAll(() => undefined);
test.afterAll(() => {
  cleanSalesOrders();
  cleanTickets('e2e wl');
});

/** `text` read in its own lines at each size, kept as `written-lines-<name>-<width>x<height>`. */
async function readInItsLines(page: Page, text: Locator, written: string, name: string): Promise<void> {
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await scrolledTo(text);
    expect((await text.innerText()).trim(), `${name} at ${size.width}`).toContain(written);
    expect(await horizontalOverflow(page), `${name} at ${size.width}: no sideways scroll`).toBeLessThanOrEqual(0);
    await capture(page, `written-lines-${name}-${size.width}x${size.height}`);
  }
}

/** A visitor without a session, in Spanish. */
async function visitor(browser: Browser): Promise<Page> {
  return (await browser.newContext({ viewport: FLEET_SIZES[0], locale: 'es-ES' })).newPage();
}

test('ONLINE_BOOKING-F01: the confirmation and the policy, on the page and on the link of the booking', async ({ browser }) => {
  const { context: owner } = await ownerPage(browser, '/online_booking/bookings', FLEET_SIZES[0]);
  const page = await visitor(browser);
  const day = aMonday(1);
  try {
    const who = await cast(owner, `${TAG} ${RUN}`, day);
    const policy = 'Avísanos con 24 h.\nSi no, se cobra la mitad.';
    await post(owner, '/online_booking/settings', { confirmation_message: '¡Gracias!\nTrae tu última factura.', cancellation_policy: policy }, 200);
    await page.goto(`${A}/p/a/book`);
    await page.locator(`[data-testid=ob-preview-service-${who.service.id}]`).click();
    await pickDay(page, page.locator('[data-testid=ob-preview-day]'), day);
    await page.locator('[data-testid="ob-preview-time-10:00"]').click();
    await page.locator('[data-testid=ob-preview-name] input').fill(`${TAG} Marta ${RUN}`);
    await page.locator('[data-testid=ob-preview-phone] input').fill(`6${String(Date.now()).slice(-8)}`);
    await page.locator('[data-testid=ob-preview-book]').click();
    await readInItsLines(page, page.locator('[data-testid=ob-preview-booked]'), '¡Gracias!\nTrae tu última factura.', 'booked');

    await page.locator('[data-testid=ob-preview-view]').click();
    await readInItsLines(page, page.locator('[data-testid=ob-preview-policy]'), policy, 'booking-seen');
    await page.goto((await page.locator('[data-testid=ob-preview-token] a').getAttribute('href')) ?? '');
    await readInItsLines(page, page.locator('[data-testid=ob-preview-policy]'), policy, 'booking-link');
  } finally {
    await page.context().close();
    await owner.close();
  }
});

test('WEBSITE-F10: «About us» and the description of a product, on the public website', async ({ browser }) => {
  const { owner, found } = await ownerOfTheSite(browser, FLEET_SIZES[0]);
  const page = await visitor(browser);
  const lines = 'Somos tres consultores.\nTrabajamos en tu oficina.\nRespondemos en 24 h.';
  try {
    const category = await createCategory(owner.context, `E2E WL ${RUN}`, 1);
    await createProduct(owner.context, { name: `E2E Tostada ${RUN}`, sku: `E2E-WLW-${RUN}`, price: 350, description: DESCRIPTION, category_ids: [category] });
    await publishSite(owner.context, {
      template: 'classic',
      theme: found.theme,
      content: {
        ...found.content,
        about: { hidden: false, title: '', text: `${lines}\n\n**Pregunta** sin compromiso.`, image: null },
        catalog: { hidden: false, title: '', source: 'inventory', category_ids: [category], show_prices: true },
      },
    });
    const refreshed = page.waitForResponse((answer) => answer.url().endsWith('/api/website/public/catalog'));
    expect((await page.goto(`${A}/`))?.status()).toBe(200);
    await (await refreshed).finished();
    const about = page.locator('#about .ws-prose');
    await expect(about.locator('p')).toHaveCount(2);
    await expect(about.locator('strong')).toHaveText('Pregunta');
    await readInItsLines(page, about, lines, 'website-about');
    await readInItsLines(page, page.locator('[data-ep-block=catalog] .card', { hasText: `E2E Tostada ${RUN}` }), DESCRIPTION, 'website-catalog');
  } finally {
    await page.context().close();
    await menuSpecDone(owner, found);
  }
});

test('ONLINE_ORDER-F02: the description of a dish, on the menu a table opens and in the dish', async ({ browser }) => {
  const started = await startPhoneRun(browser, `e2e WL ${RUN}`, { name: `e2e Tostada ${RUN}`, sku: `E2E-WLO-${RUN}`, price: 350 });
  const { owner, phone, run } = started;
  try {
    await post(owner, '/inventory/products/update', { id: run.productId, description: DESCRIPTION }, 200);
    const table = await runTable(started, `L${RUN.slice(-4)}`);
    await phone.goto(`${A}/p/a/order/${await newTableCode(owner, table)}`);
    const dish = shown(phone).locator(`[data-testid=oo-menu-dish-${run.productId}]`);
    await readInItsLines(phone, dish, DESCRIPTION, 'table-menu');
    await dish.click();
    await readInItsLines(phone, phone.locator('[data-testid=oo-dish-about]'), DESCRIPTION, 'table-dish');
  } finally {
    await endPhoneRun(started);
  }
});

test('SALES_ORDER-F09: the note of an order', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/');
  try {
    const shop = await shopFor(context, `wl${RUN}`);
    const lines = [{ product_id: shop.beer.id, boxes: 2, discount: '0' }];
    const order = await post<{ id: string }>(context, '/sales_order/orders', { customer_id: shop.bar.id, lines, delivery_date: '2099-01-05', note: WRITTEN });
    await openWhenFree(page, `${A}/sales_order/orders?search=${encodeURIComponent(shop.bar.name)}&open=${order.id}&modal=record`);
    const view = page.locator('ion-modal[data-testid=sales-order-view]:not(.overlay-hidden)');
    await readInItsLines(page, hook(view, 'sales-order-view-meta'), WRITTEN, 'sales-order');
  } finally {
    await context.close();
  }
});

test('KITCHEN-F01: the notes of a ticket and of its dish, on the kitchen display', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/');
  try {
    await turnOnMissing(context, A, ['kitchen'], []);
    const label = `e2e wl ${RUN}`;
    await post(context, '/kitchen/tickets', { label, notes: WRITTEN, items: [{ name: 'Tostada', quantity: '1', notes: 'Sin cebolla\nMuy hecha' }] });
    await openWhenFree(page, `${A}/kitchen/display`);
    const ticket = shown(page).locator('.ep-order-ticket', { hasText: label });
    await readInItsLines(page, ticket.locator('.ep-order-ticket__dish-note'), 'Sin cebolla\nMuy hecha', 'kitchen-dish');
    await readInItsLines(page, ticket.locator('.ep-order-ticket__notes'), WRITTEN, 'kitchen-ticket');
  } finally {
    await context.close();
  }
});

test('SALE-F29: the note of a line, on the receipt', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/');
  try {
    await drawerOff(context);
    const coffee = await createProduct(context, { name: `E2E Café ${RUN}`, sku: `E2E-WLS-${RUN}`, price: 150 });
    const sale = await chargeByApi(context, {
      idempotency_key: `wl-${RUN}`,
      lines: [{ product_id: coffee.id, quantity: '1', notes: 'Leche de avena\nMuy caliente' }],
      payments: [{ method: 'cash', tendered: 200 }],
    });
    await readInItsLines(page, (await receiptWindow(page, sale)).locator('.sale-receipt__note'), 'Leche de avena\nMuy caliente', 'receipt');
  } finally {
    await context.close();
  }
});
