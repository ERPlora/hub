// flow: BASE-F138
// «Download» of a list of Tables, Kitchen, Tasks and Printing against the stack: each searched for this run's own record
// and downloaded in Excel, read back with its headers and its values in the person's language, as the screen says them
// (a check's status, a ticket's, a task's status and priority, a print job's role and status).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { downloadFrom } from './list-tools-helpers';
import { testid } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const DESK = { width: 1280, height: 900 };
const SIZES = [{ width: 390, height: 844 }, { width: 820, height: 1180 }, DESK] as const;
const RUN = stamp();
const MARK = `e2e flr ${RUN}`;
const NEEDED = ['inventory', 'sale', 'table', 'kitchen', 'task', 'printing'];
const turnedOn: string[] = [];
const made = { session: '', table: '', zone: '', task: '' };

async function post<T>(context: BrowserContext, path: string, body: unknown): Promise<T> {
  const res = await api<T>(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBeLessThan(300);
  return res.data;
}

/** The kitchen's and the printing's rows of this run, which no command deletes (a print job is never deleted). */
function cleanKitchenAndPrinting(): void {
  const tickets = "select id from kitchen_ticket where label like 'e2e flr %'";
  psql(`delete from printing_printjob where reference like 'e2e flr %' or printer_id in (select id from printing_printer where name like 'e2e flr %')`);
  psql(`delete from kitchen_logentry where ticket_id in (${tickets})`);
  psql(`delete from kitchen_ticketitem where ticket_id in (${tickets})`);
  psql(`delete from kitchen_ticket where id in (${tickets})`);
  psql("delete from printing_printer where name like 'e2e flr %'");
}

test.beforeAll(async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const { context } = await localOwner(browser, DESK);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await localOwner(browser, DESK);
  if (made.session) {
    await api(context, A, 'POST', '/table/sessions/close', { id: made.session });
    await api(context, A, 'POST', '/table/sessions/delete', { id: made.session });
  }
  if (made.table) await api(context, A, 'POST', '/table/tables/delete', { id: made.table });
  if (made.zone) await api(context, A, 'POST', '/table/zones/delete', { id: made.zone });
  if (made.task) await api(context, A, 'POST', '/task/tasks/delete', { id: made.task });
  cleanKitchenAndPrinting();
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The list `table` of `path` searched for `text` (one row left) and downloaded in Excel: its rows, headers first. */
async function downloadedSheet(page: Page, path: string, table: string, text: string): Promise<unknown[][]> {
  await page.goto(`${A}${path}`);
  await testid(page, `${table}-search`).locator('input').fill(text);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(1);
  const file = await downloadFrom(page, table, 'xlsx');
  expect(file.suggestedFilename()).toMatch(/-\d{4}-\d{2}-\d{2}\.xlsx$/);
  const saved = join(SHOTS, `${table}-${RUN}.xlsx`);
  await file.saveAs(saved);
  const [{ data }] = await readXlsxFile(saved);
  return data;
}

/** The value of each header named in `wanted`, in the only row of `sheet`. */
function cellsOf(sheet: unknown[][], wanted: readonly string[]): unknown[] {
  const [headers, ...rows] = sheet;
  expect(rows).toHaveLength(1);
  return wanted.map((header) => rows[0][headers.indexOf(header)]);
}

test('BASE-F138 — Tables: the open checks searched download in Excel with their status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const number = String(Date.now() % 100_000_000);
    made.zone = (await post<{ id: string }>(context, '/table/zones', { name: `E2E FLR ${RUN}` })).id;
    made.table = (await post<{ id: string }>(context, '/table/tables', { zone_id: made.zone, number, capacity: 4 })).id;
    made.session = (await post<{ id: string }>(context, '/table/sessions/open', { table_id: made.table, guests_count: 2 })).id;
    const sheet = await downloadedSheet(page, '/table/sessions', 'table-sessions', number);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      writeFileSync(join(SHOTS, `table-sessions-${size.width}.png`), await capture(page, `list-tools-floor-sessions-${size.width}`));
    }
    expect(sheet[0]).toEqual(expect.arrayContaining(['Mesa', 'Zona', 'Comensales', 'Apertura', 'Estado']));
    expect(cellsOf(sheet, ['Mesa', 'Zona', 'Comensales', 'Estado'])).toEqual([number, `E2E FLR ${RUN}`, 2, 'Abierta']);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Kitchen: a ticket searched downloads in Excel with its status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const dish = await createProduct(context, { name: `E2E FLR ${RUN} Burger`, sku: `E2E-FLR-${RUN}`, price: 1200, tax_category_key: 'restaurant.food' });
    const order = await post<{ id: string }>(context, '/sale/orders', { label: MARK });
    await post(context, '/sale/orders/add_line', { order_id: order.id, product_id: dish.id, quantity: '1' });
    const ticket = await post<{ number: string }>(context, '/kitchen/tickets/send', { order_id: order.id });
    const sheet = await downloadedSheet(page, '/kitchen/tickets', 'kitchen-tickets', MARK);
    expect(sheet[0]).toEqual(expect.arrayContaining(['Comanda', 'Destino', 'Tipo', 'Prioridad', 'Estado', 'Total']));
    // The two halves of the cell the screen paints, «#0132 Mesa 3»: the ticket's last four digits and where it goes.
    const said = ['Comanda', 'Destino', 'Prioridad', 'Estado', 'Total'];
    expect(cellsOf(sheet, said)).toEqual([ticket.number.slice(-4), MARK, 'Normal', 'Por preparar', 12]);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Tasks: a task searched downloads in Excel with its status and priority in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const title = `E2E FLR ${RUN} Inventario de la cámara`;
    made.task = (await post<{ id: string }>(context, '/task/tasks', { title, priority: 'high' })).id;
    const sheet = await downloadedSheet(page, '/task/tasks', 'task-tasks', `E2E FLR ${RUN}`);
    expect(sheet[0]).toEqual(expect.arrayContaining(['Título', 'Nº', 'Estado', 'Prioridad', 'Vence']));
    expect(cellsOf(sheet, ['Título', 'Estado', 'Prioridad'])).toEqual([title, 'Por hacer', 'Alta']);
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Printing: a print job searched downloads in Excel with its role and status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const name = `e2e flr ${RUN} Grill`;
    const printer = await post<{ id: string }>(context, '/printing/printers', { name, kind: 'network', address: '10.0.0.63', usage: 'kitchen' });
    await post(context, '/printing/jobs', {
      document_type: 'kitchen_order',
      document: { order_number: 7, table: '4', items: [{ name: 'Paella', quantity: 2 }] },
      source_ref: MARK,
      job_key: `e2e-flr-${RUN}`,
      printer: printer.id,
    });
    const sheet = await downloadedSheet(page, '/printing/jobs', 'printing-jobs', MARK);
    expect(sheet[0]).toEqual(expect.arrayContaining(['Documento', 'Función', 'Impresora', 'Estado', 'Intentos']));
    expect(cellsOf(sheet, ['Documento', 'Función', 'Impresora', 'Estado'])).toEqual([`Comanda de cocina ${MARK}`, 'Cocina', name, 'Pendiente']);
  } finally {
    await context.close();
  }
});
