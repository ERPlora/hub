// flow: BASE-F138
// «Download» of the lists of Customers, Invoicing and Expenses against the stack, in Spanish: Tags found by name (each
// color by its name), Quotes found by their customer (an expired one says so) and Expenses found by number (the
// register entry as year-number), each in Excel, PDF and CSV; the Excel read back, headers and cells. The files stay in
// DT_TOOLBAR_SHOTS (`/tmp/dt-toolbar-hub-shots` by default) to be looked at.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { deleteQuotes } from './invoice-helpers';
import { downloadFrom, type ListFormat } from './list-tools-helpers';
import { testid } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const DESK = { width: 1280, height: 900 };
const SIZES = [{ width: 390, height: 844 }, { width: 820, height: 1180 }, DESK] as const;
const NEEDED = ['customer', 'invoice', 'expense'];
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const { context } = await localOwner(browser, DESK);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await localOwner(browser, DESK);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The list of the table `table`, found by `search`, downloaded in the three formats and kept as `name`; the Excel's
 *  rows, its headers first. */
async function downloaded(page: Page, table: string, search: string, name: string): Promise<unknown[][]> {
  await testid(page, `${table}-search`).locator('input').fill(search);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(1);
  for (const format of ['xlsx', 'pdf', 'csv'] as ListFormat[]) {
    await (await downloadFrom(page, table, format)).saveAs(join(SHOTS, `${name}.${format}`));
  }
  expect(readFileSync(join(SHOTS, `${name}.pdf`)).subarray(0, 4).toString()).toBe('%PDF');
  const [{ data }] = await readXlsxFile(readFileSync(join(SHOTS, `${name}.xlsx`)));
  return data.map((row) => [...row]);
}

test('BASE-F138 — Tags found by name download with the name of their color', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  const name = `E2E Descarga ${stamp()}`;
  const tag = await api<{ id: string }>(context, A, 'POST', '/customer/tags', { name, color: 'success' });
  try {
    await page.goto(`${A}/customer/tags`);
    const rows = await downloaded(page, 'customer-tags', name, 'etiquetas');
    for (const size of SIZES) {
      await page.setViewportSize(size);
      writeFileSync(join(SHOTS, `etiquetas-${size.width}.png`), await capture(page, `list-downloads-tags-${size.width}`));
    }
    expect(rows).toEqual([
      ['Nombre', 'Color', 'Clientes', 'Activa'],
      [name, 'Verde', 0, 'Activas'],
    ]);
  } finally {
    await api(context, A, 'POST', '/customer/tags/delete', { id: tag.data.id });
    await context.close();
  }
});

test('BASE-F138 — an expired quote downloads as expired', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  const customer = `E2E Descarga ${stamp()}`;
  const work = { description: 'Horas', quantity: '2', unit_price: 4000, tax_rate: '21' };
  const quote = await api<{ id: string; number: string }>(context, A, 'POST', '/invoice/quotes', {
    customer_name: customer,
    lines: [work],
    date: '2026-01-05',
    valid_until: '2026-01-20',
  });
  try {
    expect((await api(context, A, 'POST', '/invoice/quotes/mark_sent', { number: quote.data.number })).status).toBe(200);
    await page.goto(`${A}/invoice/quotes`);
    const rows = await downloaded(page, 'quote-list', customer, 'presupuestos');
    expect(rows[0]).toEqual(['Número', 'Cliente', 'Total', 'Estado', 'Fecha', 'Válido hasta']);
    expect(rows.slice(1).map((row) => [row[0], row[1], row[2], row[3]])).toEqual([[quote.data.number, customer, 96.8, 'Caducado']]);
  } finally {
    deleteQuotes(`'${quote.data.id}'`);
    await context.close();
  }
});

test('BASE-F138 — Expenses found by number download with their register entry and status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  const run = stamp();
  const sha = `e2e-download-${run}`.padEnd(64, '0').slice(0, 64);
  psql(
    'insert into expense_expense (id, kind, status, supplier_name, supplier_tax_id, number, issue_date, total, ' +
      'withholding_amount, category, paid, file_key, file_name, file_type, file_size, file_sha256, reading_failure, ' +
      'reading_attempts, registry_year, registry_number, confirmed_at, created_at, updated_at) values (gen_random_uuid(), ' +
      `'invoice', 'confirmed', 'Luz E2E', 'A95758389', 'F-${run}', current_date, 12100, 0, 'supplies', false, ` +
      `'e2e/${run}.pdf', 'e2e-${run}.pdf', 'application/pdf', 100, '${sha}', '', 1, 1990, 7, now(), now(), now())`,
  );
  try {
    await page.goto(`${A}/expense/expenses`);
    const rows = await downloaded(page, 'expense-table', `F-${run}`, 'gastos');
    expect(rows[0]).toEqual(['Proveedor', 'Registro', 'Número', 'Fecha', 'Base', 'IVA', 'Total', 'Estado', 'Pagada']);
    expect([rows[1][1], rows[1][2], rows[1][6], rows[1][7], rows[1][8]]).toEqual(['1990-7', `F-${run}`, 121, 'Confirmado', 'No']);
  } finally {
    psql(`delete from expense_expense where file_sha256 = '${sha}'`);
    await context.close();
  }
});
