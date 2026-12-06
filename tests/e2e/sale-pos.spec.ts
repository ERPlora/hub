// The till in Chrome (SALE-F01, F02, F04, F05, F07, F13; apps/sale/WORKBOOK.md), crossing the real apps:
// Inventory's products priced at Taxes' real VAT (Spain), a Customers card on the check, a quick note on
// a line. The owner sells in cash with change and sees the ticket with its VAT row; sells by card to a
// customer found in the till; a product without tax category is refused; on a phone the cart is the
// drawer behind the FAB; the employee charges and sees «Void» and «Refund» (each asks a manager's approval:
// sale-approval.spec.ts) but never reads the figures. While the cash tendered is missing or short, «Charge» is
// greyed and its native button is announced unavailable. A marked
// line is charged on its own (SALE-F22) with its ticket, and the rest closes the check; on full screen
// the checkout sheet still opens and charges on top of the till. In Spanish its search boxes are named by
// their hint, never Ionic's English «search text» (flow: sale-pos).
// Screenshots of the till in the three viewports. What this file creates is deleted after it.
import { expect, type Page, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { hostPage, login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { capturedFitting } from './screen';
import { offersRowAction } from './service-helpers';
import { cleanUp as cleanCustomers, createCard, e2eName, spanishMobile } from './customer-helpers';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { snapshotSeries } from './invoice-helpers';
import { cleanSales, drawerOff, expectTakes, newestSaleOf, openTillCart, restoreDrawer, shots, stamp, VIEWPORTS } from './sale-helpers';

const RUN = stamp();
let water: Product;
let shirt: Product;
let untaxed: Product;
let juice: Product;
let cake: Product;
let coffee: Product;
let customer: { id: string; name: string };
let methods: Record<string, string>;

test.afterAll(() => {
  // The kitchen tickets this file's rounds opened (their dishes name its products): they go with their checks, or
  // the next spec's kitchen display and cash close show them as their own.
  const tickets = psql(`select coalesce(string_agg(distinct quote_literal(ticket_id::text), ','), 'null') from kitchen_ticketitem where name like '% ${RUN}'`);
  // What this worker's `RUN` charged: after a failed test Playwright starts a new worker, whose `beforeAll` makes a new
  // `RUN` that may charge nothing (the tests after the failure), so no round of its own reaches the kitchen.
  const charged = Number(psql(`select count(*) from sale_saleline where sku like 'E2E-POS-%-${RUN}'`));
  cleanSales();
  cleanCustomers();
  cleanInventory();
  restoreDrawer();
  // What it charged reached the kitchen: Kitchen is free and on in every business (base.entitlement), and «Charge»
  // sends what is pending first. Not read from `/me`, which the till also reads: a Kitchen said «off» by
  // mistake would stop both the rounds and this check. Without it the check below would be empty by mistake.
  if (charged > 0) expect(tickets, `the rounds of ${RUN} reached the kitchen`).not.toBe('null');
  if (tickets === 'null') return;
  expect(
    psql(`select (select count(*) from kitchen_ticket where id::text in (${tickets})) + (select count(*) from kitchen_ticketitem where ticket_id::text in (${tickets})) + (select count(*) from kitchen_logentry where ticket_id::text in (${tickets}))`),
    `kitchen rows of ${RUN} left behind`,
  ).toBe('0');
});

test.beforeAll(async ({ browser }) => {
  // Card charges issue tickets (F2) when the hub has an issuer: the cleanup gives their numbers back.
  snapshotSeries();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  // Cash without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(context);
  water = await createProduct(context, { name: `E2E Water ${RUN}`, sku: `E2E-POS-W-${RUN}`, price: 110, tax_category_key: 'restaurant.drink' });
  shirt = await createProduct(context, { name: `E2E Shirt ${RUN}`, sku: `E2E-POS-S-${RUN}`, price: 1210, tax_category_key: 'product.generic' });
  juice = await createProduct(context, { name: `E2E Juice ${RUN}`, sku: `E2E-POS-J-${RUN}`, price: 250, tax_category_key: 'restaurant.drink' });
  cake = await createProduct(context, { name: `E2E Cake ${RUN}`, sku: `E2E-POS-C-${RUN}`, price: 400, tax_category_key: 'restaurant.drink' });
  coffee = await createProduct(context, { name: `E2E Coffee ${RUN}`, sku: `E2E-POS-K-${RUN}`, price: 150, tax_category_key: 'restaurant.drink' });
  untaxed = await createProduct(context, { name: `E2E Untaxed ${RUN}`, sku: `E2E-POS-U-${RUN}`, price: 500, tax_category_key: 'product.generic' });
  psql(`update inventory_product set tax_category_id = null where id = '${untaxed.id}'`);
  const card = await createCard(context, { name: e2eName('Ana'), phone: spanishMobile() });
  customer = { id: card.id, name: card.name };
  const list = await api<{ rows: { id: string; type: string }[] }>(context, A, 'GET', '/sale/payment_methods');
  methods = Object.fromEntries(list.data.rows.map((row) => [row.type, row.id]));
  await context.close();
});

async function tillReady(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await shown(page).locator('[data-testid^=pos-product-], [data-testid=pos-grid-empty]').first().waitFor({ state: 'visible' });
}

/** Adds a product the way a person finds it: the magnifier, its SKU, the result. */
async function addBySearch(page: Page, product: Product): Promise<void> {
  await shown(page).locator('[data-testid=pos-search-trigger]').click();
  const search = page.locator('[data-testid=pos-search]');
  await search.locator('input').fill(product.sku);
  await search.locator(`[data-testid=pos-search-${product.id}]`).click();
}

const lineOf = (page: Page, name: string) =>
  shown(page).locator('[data-testid^=pos-line-]').filter({ hasText: name }).filter({ has: page.locator('[data-testid=pos-qty-plus], [data-testid$=-void]') });

test('SALE-F01: the owner sells two shirts in cash, gets the change and the ticket with its 21 % VAT @smoke', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addBySearch(page, shirt);
  await expect(lineOf(page, shirt.name)).toBeVisible();
  await lineOf(page, shirt.name).locator('[data-testid=pos-qty-plus]').click();
  // The total is the server's valuation of the check.
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/24[.,]20/);
  await shots(page, 'sale-pos', tillReady);

  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/24[.,]20/);
  for (const key of ['5', '0']) await sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await expect(sheet.locator('[data-testid=sale-checkout-change]')).toContainText(/25[.,]80/);
  await page.screenshot({ path: shot('sale-checkout-cash-1440') });
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();

  // The ticket opens on its own: its number, the VAT row and the total.
  const receipt = page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');
  await expect(receipt).toBeVisible();
  await expect(receipt).toContainText(/21\s?%/);
  await expect(receipt).toContainText(/24[.,]20/);
  await page.screenshot({ path: shot('sale-pos-ticket-1440') });

  const sale = await newestSaleOf(context, shirt.sku);
  expect((({ total, subtotal, tax_total, change_total }) => ({ total, subtotal, tax_total, change_total }))(sale)).toEqual({
    total: 2420,
    subtotal: 2000,
    tax_total: 420,
    change_total: 2580,
  });
  expect(sale.lines.map((line) => [line.tax_rate, line.line_total])).toEqual([['21.00', 2420]]);
  expect(sale.payments.map((p) => [p.method_type, p.tendered, p.change])).toEqual([['cash', 5000, 2580]]);
});

// The sheet opens with «Charge» disabled while the total loads; Ionic then takes the host's `aria-disabled` away and
// copies a host's `aria-*` to its native button only when it loads. The grey and what a screen reader announces are
// both read where they live: the dimming on the host, the state on its native button.
test('SALE-F01: while the cash tendered is missing or short, «Charge» is greyed and announced unavailable', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addBySearch(page, coffee);
  await expect(lineOf(page, coffee.name)).toBeVisible();
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  const charge = sheet.locator('[data-testid=sale-checkout-confirm]');
  const greyed = async (blocked: boolean) => {
    await expectTakes(charge, !blocked);
    await expect(charge).toHaveCSS('opacity', blocked ? '0.75' : '1');
  };
  const press = (key: string) => sheet.locator(`[data-testid=sale-checkout-keypad-${key}]`).click();
  await expect(sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/1[.,]50/);
  await greyed(true);

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await press('clear');
    await greyed(true);
    await press('1');
    await greyed(true);
    await capture(page, `sale-checkout-charge-short-${vp.label}`);
    await press('5');
    await greyed(false);
  }
  await charge.click();
  await expect(sheet).toBeHidden();
});

test('SALE-F05 and F13: a check with a customer found in the till and a quick note is charged by card @smoke', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/sale/pos');
  const note = await api<{ id: string }>(context, A, 'POST', '/sale/quick_notes', { text: `e2e no ice ${RUN}`, sort_order: 1 });
  expect(note.status).toBe(201);
  await tillReady(page);
  await addBySearch(page, water);
  const line = lineOf(page, water.name);
  await expect(line).toBeVisible();

  // The quick note, from its chip.
  await line.locator('[data-testid$=-note]').first().click();
  await page.locator(`[data-testid=pos-quick-note-${note.data.id}]`).click();
  await page.locator('[data-testid=pos-note-save]').click();
  await expect(line).toContainText(`e2e no ice ${RUN}`);

  // The customer, searched in Customers' own search from the cart.
  await shown(page).locator('[data-testid=customer-search-trigger]').click();
  const search = page.locator('[data-testid=customer-search-modal]');
  await search.locator('[data-testid=customer-picker-search] input').fill(customer.name);
  await search.locator(`[data-testid=customer-picker-result-${customer.id}]`).click();
  await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toContainText(customer.name);

  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${methods.card}]`).click();
  await expect(sheet.locator('[data-testid=sale-checkout-exact]')).toBeVisible();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();

  const sale = await newestSaleOf(context, water.sku);
  expect((({ total, customer_id, customer_name }) => ({ total, customer_id, customer_name }))(sale)).toEqual({
    total: 110,
    customer_id: customer.id,
    customer_name: customer.name,
  });
  expect(sale.lines[0].tax_rate).toBe('10.00');
  expect(sale.payments.map((p) => p.method_type)).toEqual(['card']);
});

/** On the till already open, a check of the juice and the cake (6.50): what SALE-F22 charges a part of. */
async function juiceAndCake(page: Page): Promise<void> {
  await tillReady(page);
  await addBySearch(page, juice);
  await expect(lineOf(page, juice.name)).toBeVisible();
  await addBySearch(page, cake);
  await expect(lineOf(page, cake.name)).toBeVisible();
}

/** Taps the line of `product` itself, never its buttons: it is marked, or unmarked, for a part charge. */
const toggleMark = (page: Page, product: Product) => lineOf(page, product.name).locator('[data-testid$=-mark]').click();

test('SALE-F22: a marked line is charged on its own with its ticket, and the rest closes the check', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/sale/pos');
  await juiceAndCake(page);
  await toggleMark(page, juice);

  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid=sale-checkout-partial]')).toContainText(/6[.,]50/);
  await expect(sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/2[.,]50/);
  await sheet.locator(`[data-testid=sale-checkout-method-${methods.card}]`).click();
  await page.screenshot({ path: shot('sale-checkout-partial-1280') });
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();

  // The part's own ticket opens too; behind it, the check stays open with what is left.
  const documentModal = page.locator('[data-testid=sale-document-modal]');
  await expect(documentModal.locator('[data-testid=sale-receipt]')).toContainText(/2[.,]50/);
  await documentModal.locator('[data-testid=sale-document-close]').click();
  await expect(documentModal).toBeHidden();
  await expect(lineOf(page, cake.name)).toBeVisible();
  await expect(lineOf(page, juice.name)).toHaveCount(0);
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/4[.,]00/);
  const part = await newestSaleOf(context, juice.sku);
  expect([part.total, part.lines.map((line) => line.sku)]).toEqual([250, [juice.sku]]);

  // The rest closes the check: its ticket, and the till starts afresh.
  await shown(page).locator('[data-testid=pos-charge]').click();
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-testid=sale-checkout-total]')).toContainText(/4[.,]00/);
  await sheet.locator(`[data-testid=sale-checkout-method-${methods.card}]`).click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  await expect(documentModal.locator('[data-testid=sale-receipt]')).toContainText(/4[.,]00/);
  await documentModal.locator('[data-testid=sale-document-close]').click();
  await expect(shown(page).locator('[data-testid=pos-cart-empty]')).toBeVisible();
  const rest = await newestSaleOf(context, cake.sku);
  expect([rest.total, rest.lines.map((line) => line.sku)]).toEqual([400, [cake.sku]]);
});

const FLEET_SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;

test('SALE-F22: with a line marked, «Charge» says what it will charge and «Total» stays the whole check', async ({ page, context }) => {
  await page.setViewportSize(FLEET_SIZES[0]);
  await login(page, A, '/sale/pos');
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await page.goto(`${A}/sale/pos`);
  await juiceAndCake(page);
  const charge = shown(page).locator('[data-testid=pos-charge]');
  await expect(charge.locator('button')).toHaveAccessibleName(/Cobrar · 6,50\s€/);
  // The cash icon and the amount: «Cobrar» is its name, not its text.
  await expect(charge).toHaveText(/^\s*6,50\s€\s*$/);

  await toggleMark(page, juice);
  await expect(charge.locator('button')).toHaveAccessibleName(/Cobrar 1 línea · 2,50\s€/);
  await expect(charge).toHaveText(/^\s*2,50\s€\s*$/);
  await expect(shown(page).locator('[data-testid=pos-total]')).toContainText(/6,50/);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await openTillCart(page);
    await expect(charge).toBeInViewport({ ratio: 1 });
    const clipped = await charge.evaluate((el) => {
      const native = el.shadowRoot?.querySelector('.button-native');
      return native ? native.scrollWidth - native.clientWidth : -1;
    });
    expect(clipped, `«Charge» fits its text at ${size.width}x${size.height}`).toBe(0);
    await capturedFitting(page, `sale-pos-marked-charge-${size.width}x${size.height}`, `${size.width}x${size.height}`);
  }

  await toggleMark(page, cake);
  await expect(charge.locator('button')).toHaveAccessibleName(/Cobrar 2 líneas · 6,50\s€/);
  await toggleMark(page, juice);
  await toggleMark(page, cake);
  await expect(charge.locator('button')).toHaveAccessibleName(/Cobrar · 6,50\s€/);
});

test('full screen: the whole page goes full screen and the checkout sheet opens and charges on top', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await shown(page).locator('[data-testid=pos-screen-menu]').click();
  await page.locator('ion-popover [data-testid=pos-fullscreen]').click();
  // The page itself, not a piece of it: the sheets live in the app's root, outside the till.
  await expect.poll(() => page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(true);
  try {
    await addBySearch(page, water);
    await shown(page).locator('[data-testid=pos-charge]').click();
    const sheet = page.locator('[data-testid=sale-checkout-modal]');
    await expect(sheet).toBeVisible();
    await sheet.locator(`[data-testid=sale-checkout-method-${methods.card}]`).click();
    await page.screenshot({ path: shot('sale-pos-fullscreen-checkout') });
    // Playwright clicks only what is on top at that point: the sheet is above the full-screen page.
    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    await expect(sheet).toBeHidden();
    await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
    expect((await newestSaleOf(context, water.sku)).total).toBe(110);
  } finally {
    await page.evaluate(() => (document.fullscreenElement ? document.exitFullscreen() : undefined));
  }
});

test('SALE-F07: a product without tax category is marked and never enters the check', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await expect(shown(page).locator('[data-testid=pos-catalog-health]')).toBeVisible();
  await shown(page).locator('[data-testid=pos-search-trigger]').click();
  const search = page.locator('[data-testid=pos-search]');
  await search.locator('input').fill(untaxed.sku);
  const result = search.locator(`[data-testid=pos-search-${untaxed.id}]`);
  await expect(result).toBeVisible();
  await expect(result).toContainText(/tax|IVA/);
  await expectTakes(result, false);
  // It still takes the tap (to say why), so the mouse clicks it as a finger would.
  await result.click({ force: true });
  await expect(lineOf(page, untaxed.name)).toHaveCount(0);
  await page.screenshot({ path: shot('sale-pos-untaxed') });
});

// flow: sale-pos — Ionic 8 names the field of an `ion-searchbar` «search text», in English, whatever its hint says, so a
// screen reader read «search text» on the till's product search and on «Who is serving this check» (SALE-F16).
const SEARCH_VIEWPORTS = [
  { label: '390', width: 390, height: 844 },
  { label: '834', width: 834, height: 1112 },
  { label: '1440', width: 1440, height: 900 },
] as const;

for (const viewport of SEARCH_VIEWPORTS) {
  test(`sale-pos at ${viewport.label}: in Spanish the till's search boxes are named by their hint, never «search text»`, async ({ page, context }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await login(page, A, '/sale/pos');
    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await page.goto(`${A}/sale/pos`);
    await expect(page.locator('html')).toHaveAttribute('lang', /^es/);
    await tillReady(page);
    await shown(page).locator('[data-testid=pos-search-trigger]').click();
    const search = page.locator('[data-testid=pos-search]');
    await expect(search.locator('input')).toHaveAttribute('placeholder', 'Buscar producto…');
    await expect(search.locator('input')).toHaveAttribute('aria-label', 'Buscar producto…');
    await expect(search.getByRole('searchbox', { name: 'Buscar producto…', exact: true })).toBeVisible();
    await search.locator('.pos-search__list, [data-testid=pos-search-empty]').first().waitFor({ state: 'visible' });
    await page.screenshot({ path: shot(`FIX-HUB-SALE-SEARCHBARS-NAMED-IN-ENGLISH-${viewport.label}`) });
    await search.locator('[data-testid=pos-search-close]').click();
    await expect(search).toHaveCount(0);

    await openTillCart(page);
    await shown(page).locator('[data-testid=pos-staff-chip]').click();
    await page.locator('[data-testid=pos-staff-me]:visible').waitFor({ state: 'visible' });
    await expect(page.getByRole('searchbox', { name: 'Buscar en el equipo…', exact: true })).toBeVisible();
    await page.locator('[data-testid=pos-staff-cancel]:visible').click();
    await expect(page.locator('[data-testid=pos-staff-me]:visible')).toHaveCount(0);
  });
}

test('the till on a phone: the cart is the drawer behind the button with its count and total', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  await addBySearch(page, water);
  const fab = shown(page).locator('[data-testid=pos-cart-fab]');
  await expect(fab).toBeVisible();
  await expect(shown(page).locator('[data-testid=pos-cart-fab-count]')).toHaveText('1');
  await expect(shown(page).locator('[data-testid=pos-cart-fab-total]')).toContainText(/1[.,]10/);
  await page.screenshot({ path: shot('sale-pos-phone-catalog') });
  await openTillCart(page);
  // The drawer slides in (.25 s): the screenshot waits until Charge is fully on screen.
  await expect(shown(page).locator('[data-testid=pos-charge]')).toBeInViewport({ ratio: 1 });
  await page.screenshot({ path: shot('sale-pos-phone-cart') });
  await shown(page).locator('[data-testid=pos-charge]').click();
  const sheet = page.locator('[data-testid=sale-checkout-modal]');
  await expect(sheet).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${methods.card}]`).click();
  await page.screenshot({ path: shot('sale-checkout-phone') });
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet).toBeHidden();
  expect((await newestSaleOf(context, water.sku)).total).toBe(110);
});

test('the employee charges at the till and sees «Void» and «Refund» on their sale, and the figures of their own sales', async ({ browser }) => {
  const { context, page } = await hostPage(browser, A, { next: '/sale/pos', credentials: EMPLOYEE });
  try {
    await tillReady(page);
    await addBySearch(page, water);
    await shown(page).locator('[data-testid=pos-charge]').click();
    const sheet = page.locator('[data-testid=sale-checkout-modal]');
    await expect(sheet).toBeVisible();
    await sheet.locator(`[data-testid=sale-checkout-method-${methods.card}]`).click();
    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    await expect(sheet).toBeHidden();
    await page.screenshot({ path: shot('sale-pos-employee') });

    await page.goto(`${A}/sale/sales`);
    await shown(page).locator('[data-testid=sales-table-row]').first().waitFor({ state: 'visible' });
    // Today's tickets are the ones they charged: what the server counts for them, never the whole business's.
    const theirs = await api<{ tickets: number }>(context, A, 'GET', '/sale/sales/today');
    expect(theirs.status).toBe(200);
    await expect(shown(page).locator('[data-testid=sales-kpi-tickets]')).toHaveText(String(theirs.data.tickets));
    // The cashier sees «Void» and «Refund» (hub#250): either asks a
    // manager's approval, which sale-approval.spec.ts walks end to end.
    const sold = await newestSaleOf(context, water.sku);
    expect(await offersRowAction(page, 'sales-table', sold.id, 'void'), 'Void').toBe(true);
    expect(await offersRowAction(page, 'sales-table', sold.id, 'refund'), 'Refund').toBe(true);
    await page.screenshot({ path: shot('sale-sales-employee') });
  } finally {
    await context.close();
  }
});


test('a check opened by its address (/sale/pos?order=<id>, as the agenda’s «Charge» does) is on the till', async ({ page, context }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await login(page, A, '/sale/pos');
  await tillReady(page);
  const opened = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label: `e2e link ${RUN}`, lines: [{ product_id: juice.id }] });
  expect(opened.status).toBe(201);
  await page.goto(`${A}/sale/pos?order=${opened.data.id}`);
  await tillReady(page);
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`e2e link ${RUN}`);
  await expect(lineOf(page, juice.name)).toBeVisible();
  await expect(page).toHaveURL(/\/sale\/pos$/);

  // One no longer open is said in the place of the catalog, so nothing is sold on it; «Continue» gives the till back
  // with the check it had.
  const voided = await api<{ id: string }>(context, A, 'POST', '/sale/orders', { label: `e2e gone ${RUN}`, lines: [{ product_id: cake.id }] });
  expect((await api(context, A, 'POST', '/sale/orders/void', { order_id: voided.data.id })).status).toBe(200);
  await page.goto(`${A}/sale/pos?order=${voided.data.id}`);
  const gone = shown(page).locator('[data-testid=pos-linked-error]');
  await expect(gone).toContainText(/not open any more|ya no está abierta/);
  await expect(shown(page).locator('.pos-catalog')).toHaveCount(0);
  await shown(page).locator('[data-testid=pos-linked-action]').click();
  await tillReady(page);
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`e2e link ${RUN}`);
  // The check opened by its address goes, as every other this file opened (afterAll).
  expect((await api(context, A, 'POST', '/sale/orders/void', { order_id: opened.data.id })).status).toBe(200);
});
