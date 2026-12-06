// A sale charged with «Online payment», the method the till does not offer (SALE-F02, SALE-F28, SALE-F31): the Charge
// sheet does not show it, the «Payment» filter of Sales finds its sale, in English and in Spanish, what it charged goes
// back through it and what another method charged cannot. No person charges with it, so the method and its sale are made
// as an app that charges online makes them (`chargedOnline`). Screenshots in three sizes; what it makes goes at the end.
import { spawnSync } from 'node:child_process';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { login, saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { A } from './stack';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { snapshotSeries } from './invoice-helpers';
import { refundAll } from './sale-approval-helpers';
import { openCharge } from './sale-charge-helpers';
import { addToTill, asOwnerAtTheTill, chargeByApi, cleanSales, restoreDrawer, type SaleOut, stamp } from './sale-helpers';
import { capturedAtEachSize, THREE_SIZES } from './screen';
import { rowAction } from './service-helpers';

const SKU = `E2E-ONL-${stamp()}`;
const GONE = `E2E gone ${SKU}`;
let online: SaleOut;
let card: SaleOut;
let gone: SaleOut;
let shirt: Product;
let onlineId: string;

/** The method, and `sku` charged with it by the operations an app that charges online calls. */
function chargedOnline(sku: string): { method: string; sale: SaleOut } {
  const code = `
from dataclasses import replace
from live.context import Scope, system_context
from live.operations import get
from apps.sale.queries.payment_methods import TAKE_ONLINE_PAYMENT
def run(name, data):
    ctx = system_context(Scope("host", "a"))
    op = get(name)
    return op(replace(ctx, permissions=ctx.permissions | {TAKE_ONLINE_PAYMENT}), op.input.model_validate(data))
method = run("sale.payment_method.ensure_online", {})
payment = {"method_id": str(method.id), "reference": "261200000001 / 501602"}
sale = run("sale.sale.complete", {"idempotency_key": "e2e-${sku}", "lines": [{"product": "${sku}"}], "payments": [payment]})
import json
print(json.dumps({"method": str(method.id), "sale": sale.model_dump(mode="json")}))
`;
  const out = spawnSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], {
    cwd: HUB_DIR,
    env: process.env,
    encoding: 'utf8',
  });
  expect(out.status, `charging online: ${out.stderr}`).toBe(0);
  return JSON.parse(out.stdout.trim().split('\n').at(-1)!);
}

test.beforeAll(async ({ browser }) => {
  snapshotSeries();
  await asOwnerAtTheTill(browser, async (context) => {
    shirt = await createProduct(context, { name: `E2E Shirt ${SKU}`, sku: SKU, price: 1210, tax_category_key: 'product.generic' });
    card = await chargeByApi(context, { lines: [{ product: SKU }], payments: [{ method: 'card' }] });
    const own = await api<{ id: string }>(context, A, 'POST', '/sale/payment_methods', { name: GONE, type: 'other' });
    expect(own.status).toBe(201);
    gone = await chargeByApi(context, { lines: [{ product: SKU }], payments: [{ method_id: own.data.id }] });
    psql(`update sale_paymentmethod set is_active = false where id = '${own.data.id}'`);
  });
  ({ method: onlineId, sale: online } = chargedOnline(SKU));
});

test.afterAll(() => {
  cleanSales();
  psql(`delete from sale_paymentmethod where name = '${GONE}' or not available_in_pos`);
  cleanInventory();
  restoreDrawer();
});

const row = (page: Page, sale: SaleOut): Locator => shown(page).locator(`[data-testid=sales-table-row][data-id="${sale.id}"]`);

/** Sales open, with the sales of this spec's product of today. */
async function salesOpen(page: Page): Promise<void> {
  await expect(row(page, online)).toBeVisible();
}

const funnel = (page: Page) => ({
  toggle: shown(page).locator('[data-testid=sales-table-filters-toggle]'),
  panel: shown(page).locator('[data-testid=sales-table-filters-panel]'),
});

async function openTheLookup(page: Page): Promise<Locator> {
  const { toggle, panel } = funnel(page);
  await toggle.click();
  const payment = panel.locator('[data-testid=sales-table-filter-payment_method_name]');
  await payment.locator('[data-testid=sales-table-filter-payment_method_name-search]').click();
  return payment;
}

const lookupOption = (payment: Locator, name: string): Locator =>
  payment.locator(`[data-testid=sales-table-filter-payment_method_name-option][data-value="${name}"]`);

test('SALE-F02: the Charge sheet offers the methods of the till and not «Online payment»', async ({ page }) => {
  await login(page, A, '/sale/pos');
  await addToTill(page, shirt);
  const sheet = await openCharge(page);
  await expect(sheet.locator('[data-testid=sale-checkout-methods]')).toBeVisible();
  await expect(sheet.locator(`[data-testid=sale-checkout-method-${card.payments[0].method_id}]`)).toBeVisible();
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(sheet.locator(`[data-testid=sale-checkout-method-${onlineId}]`)).toHaveCount(0);
    await expect(sheet.getByText(/Online payment|Pago online/)).toHaveCount(0);
  }
  await capturedAtEachSize(page, 'SALE-F02-charge-without-online', 'pos-till');
});

test('SALE-F02: the owner cannot charge with it by the API, by its id, its name or its type', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  for (const payment of [{ method_id: onlineId }, { method: 'Online payment' }, { method: 'Pago online' }, { method: 'other' }]) {
    const body = { idempotency_key: `e2e-${stamp()}`, lines: [{ product: SKU }], payments: [payment] };
    const refused = await api<{ error: { code: string } }>(context, A, 'POST', '/sale/sales', body);
    expect([refused.status, refused.data.error.code], JSON.stringify(payment)).toEqual([409, 'sale.payment_method_not_available']);
  }
});

test('SALE-F28: the «Payment» filter offers it and finds the sale it charged, and only that one', async ({ page }) => {
  await login(page, A, '/sale/sales');
  await page.setViewportSize({ width: 1440, height: 900 });
  await salesOpen(page);
  const payment = await openTheLookup(page);
  await expect(lookupOption(payment, 'Card')).toBeVisible();
  await capturedAtEachSize(page, 'SALE-F28-online-in-the-filter', 'sales-table-filters-panel');
  await lookupOption(payment, 'Online payment').click();
  await funnel(page).panel.locator('[data-testid=sales-table-filters-apply]').click();
  await expect(row(page, card)).toHaveCount(0);
  await expect(row(page, online)).toContainText(/Online payment|Pago online/);
  await capturedAtEachSize(page, 'SALE-F28-filtered-by-online', 'sales-table-row');
});

test('SALE-F28: in Spanish the filter and the sale read «Pago online»', async ({ browser }) => {
  const { context, page } = await signedInSpanish(browser, { width: 1440, height: 900 }, '/sale/sales');
  await salesOpen(page);
  const payment = await openTheLookup(page);
  await page.keyboard.type('pago');
  await expect(lookupOption(payment, 'Online payment')).toHaveText('Pago online');
  await lookupOption(payment, 'Online payment').click();
  await funnel(page).panel.locator('[data-testid=sales-table-filters-apply]').click();
  await expect(row(page, online)).toContainText('Pago online');
  await saveSessionForTheSweep(context);
  await context.close();
});

test('SALE-F31: what another method charged cannot go back through it, in the window nor by the API', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  await page.setViewportSize({ width: 1440, height: 900 });
  await salesOpen(page);
  await rowAction(page, 'sales-table', gone.id, 'refund');
  const tender = gone.payments[0].id;
  await page.locator(`[data-testid=refund-destination-${tender}]`).click();
  const picker = page.locator(`[data-testid=refund-destination-${tender}-modal]`);
  await expect(picker.locator(`[data-testid=refund-destination-${tender}-option]`).first()).toBeVisible();
  await expect(picker.locator(`[data-value="${card.payments[0].method_id}"]`)).toBeVisible();
  await expect(picker.locator(`[data-value="${onlineId}"]`)).toHaveCount(0);
  await capturedAtEachSize(page, 'SALE-F31-destinations-without-online', 'sales-kpis');
  for (const sale of [card, gone]) {
    const allocations = [{ payment_id: sale.payments[0].id, amount: 100, to_method_id: onlineId }];
    const body = { sale_id: sale.id, reason: 'e2e', allocations };
    const refused = await api<{ error: { code: string } }>(context, A, 'POST', '/sale/sales/refund', body);
    expect([refused.status, refused.data.error.code]).toEqual([409, 'sale.refund_method_unavailable']);
  }
});

test('SALE-F31: what it charged goes back through it', async ({ page }) => {
  await login(page, A, '/sale/sales');
  await page.setViewportSize({ width: 1440, height: 900 });
  await salesOpen(page);
  await rowAction(page, 'sales-table', online.id, 'refund');
  const tender = online.payments[0].id;
  await expect(page.locator(`[data-testid=refund-tender-name-${tender}]`)).toContainText(/Online payment|Pago online/);
  await expect(page.locator(`[data-testid=refund-destination-${tender}]`)).toHaveCount(0);
  await capturedAtEachSize(page, 'SALE-F31-online-refund', 'sales-kpis');
  await refundAll(page, online);
  await expect.poll(() => psql(`select status from sale_sale where id = '${online.id}'`)).toBe('refunded');
  expect(psql(`select method_id from sale_refundpayment p join sale_refund r on r.id = p.refund_id where r.sale_id = '${online.id}'`)).toBe(onlineId);
});
