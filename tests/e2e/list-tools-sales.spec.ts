// flow: BASE-F138
// «Download» of the lists of Sections (Sales) and Tips against the stack: each list
// searched down to the row this spec made, downloaded in Excel, PDF and CSV, the Excel read back with its headings, its
// statuses and its tax in the person's language, never an internal key. The files stay in DT_TOOLBAR_SHOTS
// (`/tmp/dt-toolbar-hub-shots` by default) to be opened.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { post } from './signed-in';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { testid } from './page-on-view';
import { downloadFrom } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { localOwner } from './reports-local-auth';
import { chargeByApi, stamp } from './sale-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const DESK = { width: 1280, height: 900 } as const;

appsOnForTheFile(['sale', 'tip']);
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

test('BASE-F138 — Sections downloads its list with the tax by its name and the rate it charges today', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const name = `E2E Sección ${stamp()}`;
    await post(context, '/sale/departments', { name, tax_category_key: 'product.generic' }, 201);
    const listed = await api<{ rows: { name: string; tax_category_name: string; tax_rate_pct: string }[] }>(context, A, 'GET', `/sale/departments?search=${encodeURIComponent(name)}`);
    await searched(page, '/sale/departments', 'sale-departments', name);
    const [heading, row] = await downloaded(page, 'sale-departments', 'secciones');
    // The rate the list paints beside the tax's name, in a column of its own (hub#4939).
    expect(heading).toEqual(['Nombre', expect.stringMatching(/ que cobra$/), expect.stringMatching(/^Tipo de .+ vigente$/), 'Posición']);
    expect(row.slice(0, 3)).toEqual([name, listed.data.rows[0].tax_category_name, Number(listed.data.rows[0].tax_rate_pct)]);
    expect(row[1]).not.toBe('product.generic');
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
    await context.close();
  }
});
