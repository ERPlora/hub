// flow: BASE-F138
// «Download» of the lists of Sections (Sales), Payments, Orders (cart and checkout) and Tips against the stack: each list
// searched down to the row this spec made, downloaded in Excel, PDF and CSV, the Excel read back with its headings, its
// statuses and its tax in the person's language, never an internal key. The files stay in DT_TOOLBAR_SHOTS
// (`/tmp/dt-toolbar-hub-shots` by default) to be opened.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { post } from './cart-checkout-helpers';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { testid } from './page-on-view';
import { psql } from './psql';
import { downloadFrom } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { localOwner } from './reports-local-auth';
import { chargeByApi, stamp } from './sale-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const DESK = { width: 1280, height: 900 } as const;

appsOnForTheFile(['sale', 'payment', 'cart_checkout', 'tip']);
test.beforeAll(() => mkdirSync(SHOTS, { recursive: true }));

/** The list `table` at `path`, searched by `search` down to one row. */
async function searched(page: Page, path: string, table: string, search: string): Promise<void> {
  await page.goto(`${A}${path}`);
  await testid(page, `${table}-search`).locator('input').fill(search);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(1);
}

/** The list `table` downloaded in Excel, PDF and CSV as `name`; the Excel's rows, its headings first. */
async function downloaded(page: Page, table: string, name: string): Promise<unknown[][]> {
  const sheets: unknown[][] = [];
  for (const format of ['xlsx', 'pdf', 'csv'] as const) {
    const file = await downloadFrom(page, table, format);
    const path = join(SHOTS, `${name}.${format}`);
    await file.saveAs(path);
    const bytes = readFileSync(path);
    if (format === 'pdf') expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
    if (format === 'csv') expect(bytes.toString('utf8').replace(/^﻿/, '').trim().split('\n')).toHaveLength(2);
    if (format === 'xlsx') sheets.push(...(await readXlsxFile(bytes))[0].data);
  }
  return sheets;
}

test('BASE-F138 — Sections downloads its list with the tax by its name', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const name = `E2E Sección ${stamp()}`;
    await post(context, '/sale/departments', { name, tax_category_key: 'product.generic' }, 201);
    const listed = await api<{ rows: { name: string; tax_category_name: string }[] }>(context, A, 'GET', `/sale/departments?search=${encodeURIComponent(name)}`);
    await searched(page, '/sale/departments', 'sale-departments', name);
    const [heading, row] = await downloaded(page, 'sale-departments', 'secciones');
    expect(heading).toEqual(['Nombre', expect.stringMatching(/ que cobra$/), 'Posición']);
    expect(row.slice(0, 2)).toEqual([name, listed.data.rows[0].tax_category_name]);
    expect(row[1]).not.toBe('product.generic');
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Payments downloads its list with the status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const run = stamp();
    const method = await post<{ id: string }>(context, '/payment/methods', { name: `E2E Banco ${run}`, bank_account_ref: '' }, 201);
    const asked = { method_id: method.id, payment_date: '2026-12-01', amount: 12550, beneficiary_name: `E2E Proveedor ${run}` };
    const payment = await post<{ reference: string }>(context, '/payment/payments', asked, 201);
    await searched(page, '/payment/payments', 'payment-payments', payment.reference);
    const [heading, row] = await downloaded(page, 'payment-payments', 'pagos');
    expect(heading).toEqual(['Referencia', 'Fecha', 'Beneficiario', 'Importe', 'Estado', 'Método']);
    expect([row[0], row[2], row[3], row[4], row[5]]).toEqual([payment.reference, `E2E Proveedor ${run}`, 125.5, 'Borrador', `E2E Banco ${run}`]);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Orders downloads its list with the status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const session = `e2e-dl-${stamp().toLowerCase()}`;
    await post(context, '/cart_checkout/carts', { session_token: session, customer_email: 'ana@example.com' }, 201);
    await post(context, '/cart_checkout/items', { session_token: session, product_ref: 'p-1', product_name: 'Champú', quantity: '2', unit_price: 1250 }, 201);
    const order = await post<{ order_number: string }>(context, '/cart_checkout/checkout/initiate', { session_token: session }, 201);
    await searched(page, '/cart_checkout/orders', 'cart-checkout-orders', order.order_number);
    const [heading, row] = await downloaded(page, 'cart-checkout-orders', 'pedidos');
    expect(heading).toEqual(['Pedido', 'Email', 'Estado', 'Pago', 'Total']);
    expect([row[0], row[1], row[2], row[4]]).toEqual([order.order_number, 'ana@example.com', 'Iniciado', 25]);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Tips downloads its list with the status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const run = stamp();
    const product = await createProduct(context, { name: `E2E Propina ${run}`, sku: `E2E-TIP-DL-${run}` });
    const sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }] });
    await post(context, '/tip/tips', { sale: sale.number, method: 'card', amount: 300 }, 201);
    await searched(page, '/tip/tips', 'tip-list', sale.number);
    const [heading, row] = await downloaded(page, 'tip-list', 'propinas');
    expect(heading).toEqual(['Fecha', 'Venta', 'Para', 'Forma de pago', 'Importe', 'Estado']);
    expect([row[1], row[4], row[5]]).toEqual([sale.number, 3, 'Activa']);
  } finally {
    // A tip keeps its sale from being deleted: the next spec that clears the till's sales would fail on it.
    psql('delete from tip_tip where amount = 300 and sale_id is not null');
    await context.close();
  }
});
