// flow: business-currency (apps/cash_register, apps/invoice and apps/inventory WORKBOOK.md)
// The money of Cash register, Invoicing and Inventory is the business's: its country's currency, as erplora.com
// registered it (`PUT /internal/hubs/{id}`, signed the way the SaaS sends it), never a fixed euro. Hub `a` moves to
// Poland: the drawer (the sessions, the count by the zloty's notes and coins and the close), the invoices (list and
// detail) and the products (list and the form's «Cost (PLN)») are in złoty, in 390, 834 and 1440. Back in Spain they
// are in euros, and the invoice issued in Poland keeps its złoty. Each width leaves a capture of Cash register,
// Invoicing and Inventory, and one more back in Spain at 1440. What the run creates is deleted after it and `a`'s
// registration put back.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { registerBusinessIn, registrationOf, type Registration } from './business';
import { shot } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { rowAction } from './service-helpers';
import { createProduct, dialog, productRowById, productsReady } from './inventory-helpers';
import { openedRow } from './opened-row';
import { a4, ensureIssuer, issuedIds, issuerBackAndInvoicesGone, issuerNow, type IssuerOut, issueSheet, snapshotSeries } from './invoice-helpers';

const KEY = 'FIX-HUB-APPS-CHARGE-IN-EUR-WHATEVER-THE-COUNTRY';
const SIZES = [
  { name: '390', width: 390, height: 844 },
  { name: '834', width: 834, height: 1112 },
  { name: '1440', width: 1440, height: 900 },
] as const;
const RUN = Date.now().toString(36).toUpperCase();
const SKU = `E2E-CUR-${RUN}`;
const CUSTOMER = `e2e Talleres ${RUN}`;

/** `a`'s registration as the run found it (put back after). */
let original: Registration;
let issuer: IssuerOut;
/** The session this run opened (the only one its cleanup deletes). */
let sessionId = '';
let productId = '';

test.describe.configure({ mode: 'serial' });
test.use({ actionTimeout: 30_000 });

/** erplora.com registers `a`'s business in `country`, the way the SaaS does (`PUT /internal/hubs/{id}`, signed). */
const registerIn = (country: string): Promise<void> => registerBusinessIn(original, country);

/** A manual invoice of the run, issued through Invoicing's API (setup; the check is the screen's). */
async function issueInvoice(context: BrowserContext): Promise<{ id: string; number: string; currency: string }> {
  const created = await api<{ id: string; number: string; currency: string }>(context, A, 'POST', '/invoice/invoices', {
    customer_name: CUSTOMER,
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Luna 3, 28004 Madrid',
    lines: [{ description: 'Haircut course', quantity: '2', unit_price: 5000, tax_rate: '21' }],
  });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  issuedIds.add(created.data.id);
  return created.data;
}

async function sessionsReady(page: Page): Promise<void> {
  await shown(page).locator(`[data-testid=cash-register-sessions-row][data-id="${sessionId}"]`).first().waitFor({ state: 'visible' });
}

test.beforeAll(async ({ browser }) => {
  original = registrationOf('a');
  snapshotSeries();
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/cash_register/sessions');
  issuer = await issuerNow(context);
  await ensureIssuer(context);
  // One drawer open per business: a shift an earlier run left open is closed, at its expected.
  const current = await api<{ session: { id: string; expected_balance: number | null } | null }>(context, A, 'GET', '/cash_register/sessions/current');
  if (current.data.session) {
    const closed = await api(context, A, 'POST', '/cash_register/sessions/close', {
      session_id: current.data.session.id,
      closing_balance: Math.max(current.data.session.expected_balance ?? 0, 0),
      closing_notes: 'e2e: left open by an earlier run',
    });
    expect(closed.status).toBe(200);
  }
  productId = (await createProduct(context, { name: `E2E Gambas ${RUN}`, sku: SKU, price: 1250, cost: 820 })).id;
  const opened = await api<{ id: string }>(context, A, 'POST', '/cash_register/sessions/open', { opening_balance: 10000 });
  expect(opened.status, JSON.stringify(opened.data)).toBe(201);
  sessionId = opened.data.id;
  await context.close();
});

test.afterAll(async ({ browser }) => {
  if (original) await registerIn(original.country);
  if (sessionId) {
    psql(`delete from cash_register_count where session_id = '${sessionId}'`);
    psql(`delete from cash_register_movement where session_id = '${sessionId}'`);
    psql(`delete from cash_register_session where id = '${sessionId}'`);
  }
  psql(`delete from inventory_stockmovement where product_id in (select id from inventory_product where sku = '${SKU}')`);
  psql(`delete from inventory_product where sku = '${SKU}'`);
  await issuerBackAndInvoicesGone(browser, issuer);
});

test(`a business in Poland counts, invoices and prices in złoty in 390, 834 and 1440 (flow business-currency)`, async ({ page, context }) => {
  await registerIn('PL');
  await login(page, A, '/cash_register/sessions');
  // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
  const invoice = await issueInvoice(context);
  expect(invoice.currency).toBe('PLN');

  for (const size of SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });

    // Cash register: the open session's float and expected cash, its count by the zloty's notes and coins, its close.
    await page.goto(`${A}/cash_register/sessions`);
    await sessionsReady(page);
    // The row with what waits under it where its money does not fit (a phone).
    const row = await openedRow(page, shown(page).locator(`[data-testid=cash-register-sessions-row][data-id="${sessionId}"]`));
    await expect(row.getByText('zł').first()).toBeVisible();
    await expect(row.getByText('€')).toHaveCount(0);
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-${size.name}`), fullPage: true });

    await rowAction(page, 'cash-register-sessions', sessionId, 'count');
    const count = dialog(page, 'cash-register-count');
    await expect(count).toBeVisible();
    // 5 zł is a coin of the zloty (a note of the euro); the 500 zł note leads.
    await expect(count.locator('[data-testid="cash-register-count-denom-500"]')).toBeVisible();
    await expect(count.locator('[data-testid="cash-register-count-denom-0.01"]')).toBeVisible();
    await expect(count).toContainText('zł');
    await expect(count).not.toContainText('€');
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-count-${size.name}`) });
    await page.keyboard.press('Escape');
    await expect(count).toBeHidden();

    await rowAction(page, 'cash-register-sessions', sessionId, 'close');
    const close = dialog(page, 'cash-register-close');
    await expect(close).toBeVisible();
    await expect(close.locator('[data-testid=cash-register-close-expected]')).toContainText(/zł\s?100[.,]00|100[.,]00\s?zł/);
    await expect(close).not.toContainText('€');
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-close-${size.name}`) });
    await close.locator('[data-testid=cash-register-close-cancel]').click();
    await expect(close).toBeHidden();

    // Invoicing: the list's total, and the A4's totals in złoty as the server writes them (its PDF's, «PLN»).
    await page.goto(`${A}/invoice/invoices`);
    const listed = shown(page).locator('[data-testid=invoice-list-row]', { hasText: invoice.number }).first();
    await expect(listed).toContainText(/zł\s?121[.,]00|121[.,]00\s?zł/);
    await page.goto(`${A}/invoice/invoices/${invoice.id}`);
    const totals = a4(page).locator('.summary');
    await expect(totals.locator('.grand')).toContainText(/PLN\s?121[.,]00|121[.,]00\s?PLN/);
    await expect(totals).toContainText(/Tax base\s*PLN/);
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-invoice-${size.name}`), fullPage: true });

    // Inventory: the product's price in the list and the form's «Cost (PLN)» with its cost.
    await page.goto(`${A}/inventory/products`);
    await productsReady(page);
    const product = await openedRow(page, productRowById(page, productId));
    await expect(product.getByText(/zł\s?12[.,]50|12[.,]50\s?zł/).first()).toBeVisible();
    await expect(product.getByText('€')).toHaveCount(0);
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-inventory-${size.name}`), fullPage: true });
    await shown(page).locator('[data-testid=inventory-products-add]').click();
    const form = dialog(page, 'inventory-product-form');
    await expect(form).toBeVisible();
    await expect(form.locator('[data-testid=inventory-product-cost]')).toHaveJSProperty('label', 'Cost (PLN)');
    await untilStill(page);
    await page.screenshot({ path: shot(`${KEY}-inventory-form-${size.name}`) });
    await page.keyboard.press('Escape');
    await expect(form).toBeHidden();
  }
});

test(`in Poland the price of a manual invoice is typed with its «zł» and the invoice is in złoty (flow business-currency)`, async ({ page }) => {
  await registerIn('PL');
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/invoices');
  const customer = `e2e Kowalski ${RUN}`;
  await shown(page).locator('[data-testid=invoice-list-add]').click();
  await page.waitForURL(/\/invoice\/invoices\/new$/);
  const sheet = shown(page);
  await sheet.locator('[data-testid=invoice-recipient-name] input').fill(customer);
  await sheet.locator('[data-testid=invoice-recipient-tax-id] input').fill('B12345674');
  await sheet.locator('[data-testid=invoice-recipient-address] input').fill('Calle Luna 3, 28004 Madrid');
  await sheet.locator('[data-testid=sheet-row-1-description]').fill(`e2e Course ${RUN}`);
  await sheet.locator('[data-testid=sheet-row-1-qty]').fill('2');
  // What a till in Poland writes: the figure with its «zł», read in the business's money (never «not an amount»).
  await sheet.locator('[data-testid=sheet-row-1-price]').fill('12,50 zł');
  await sheet.locator('[data-testid=sheet-row-1-rate]').fill('21');
  await expect(sheet.locator('[data-testid=sheet-totals-total]')).toContainText(/zł\s?30[.,]25|30[.,]25\s?zł/);
  await issueSheet(page);
  await page.goto(`${A}/invoice/invoices`);
  const found = await api<{ rows: { id: string; currency: string; total_amount: number }[] }>(
    page.context(),
    A,
    'GET',
    `/invoice/invoices?search=${encodeURIComponent(customer)}&limit=10`,
  );
  expect(found.data.rows, `one invoice for ${customer}`).toHaveLength(1);
  // 2 × 12.50 zł + 21 % = 30.25 zł.
  expect([found.data.rows[0].currency, found.data.rows[0].total_amount]).toEqual(['PLN', 3025]);
  const listed = shown(page).locator('[data-testid=invoice-list-row]', { hasText: customer }).first();
  await expect(listed).toContainText(/zł\s?30[.,]25|30[.,]25\s?zł/);
});

test(`back in Spain the same screens are in euros, and the invoice issued in Poland keeps its złoty (flow business-currency)`, async ({ page, context }) => {
  await registerIn('ES');
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/cash_register/sessions');
  await sessionsReady(page);
  const row = shown(page).locator(`[data-testid=cash-register-sessions-row][data-id="${sessionId}"]`).first();
  await expect(row).toContainText(/€\s?100[.,]00|100[.,]00\s?€/);
  await untilStill(page);
  await page.screenshot({ path: shot(`${KEY}-es-1440`), fullPage: true });

  const euros = await issueInvoice(context);
  expect(euros.currency).toBe('EUR');
  await page.goto(`${A}/invoice/invoices/${euros.id}`);
  await expect(a4(page).locator('.summary .grand')).toContainText(/€\s?121[.,]00|121[.,]00\s?€/);
  // What was issued in Poland is not rewritten: it keeps the złoty it was issued in.
  const polish = [...issuedIds].find((id) => id !== euros.id);
  await page.goto(`${A}/invoice/invoices/${polish}`);
  await expect(a4(page).locator('.summary .grand')).toContainText('PLN');

  await page.goto(`${A}/inventory/products`);
  await productsReady(page);
  await expect(shown(page).locator('[data-testid=inventory-products-row]', { hasText: SKU }).first()).toContainText(/€\s?12[.,]50|12[.,]50\s?€/);
  await shown(page).locator('[data-testid=inventory-products-add]').click();
  const form = dialog(page, 'inventory-product-form');
  await expect(form.locator('[data-testid=inventory-product-cost]')).toHaveJSProperty('label', 'Cost (EUR)');
});
