// flow: BASE-F138 BASE-F85 DEMO-F01 REPORTS-F07 FLOW-F02
// «Download» of the lists of Demo, Reports, Automations and Employees › Approvals against the stack: each list,
// searched down to what this run made, comes down in Excel, PDF and CSV, the Excel with the table's headers in Spanish
// and its statuses in words; the CSV of Approvals is the record's own. The files are kept in `LIST_FILES`
// (`list-tools-helpers.ts`) to be opened by hand.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { createItem } from './demo-items';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { api } from './hub-api';
import { listFile, listInEveryFormat, searchedList } from './list-files';
import { DESK } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';

const NEEDED = ['demo', 'reports', 'flow'];
const turnedOn: string[] = [];
const RUN = stamp();

test.beforeAll(async ({ browser }) => {
  const { context } = await localOwner(browser, DESK);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  deleteFlowsNamed(`E2E Descarga ${RUN}`);
  const { context } = await localOwner(browser, DESK);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('DEMO-F01 — the items, searched, come down with their headers and their status in Spanish', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const name = `E2E Descarga ${RUN}`;
    await createItem(context, A, name);
    await page.goto(`${A}/demo/items`);
    await searchedList(page, 'demo-items', name, 1);
    const [headers, ...rows] = await listInEveryFormat(page, 'demo-items', 'demo', 1);
    expect(headers).toEqual(['Nombre', 'Estado', 'Líneas', 'Actualizado']);
    expect(rows).toHaveLength(1);
    expect(rows[0].slice(0, 3)).toEqual([name, 'Abierto', 0]);
    expect(rows[0][3]).toBeInstanceOf(Date);
  } finally {
    await context.close();
  }
});

test('REPORTS-F07 — the saved reports, searched, come down with their headers in Spanish', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const title = `E2E Descarga ${RUN}`;
    const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
    expect(created.status).toBe(201);
    expect((await api(context, A, 'POST', '/reports/reports/save', { id: created.data.id, title })).status).toBe(200);
    await page.goto(`${A}/reports/reports`);
    await searchedList(page, 'reports-list', title, 1);
    const [headers, ...rows] = await listInEveryFormat(page, 'reports-list', 'informes', 1);
    expect(headers).toEqual(['Informe', 'Cambiado', 'Guardado por', 'Bloques', 'Calculado']);
    expect(rows).toHaveLength(1);
    expect(rows[0][0]).toBe(title);
  } finally {
    await context.close();
  }
});

test('FLOW-F02 — the automations, searched, come down with their headers and their state in Spanish', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const name = `E2E Descarga ${RUN}`;
    await manualFlow(context, name, [], []);
    await page.goto(`${A}/flow/automations`);
    await searchedList(page, 'flow-list', name, 1);
    const [headers, ...rows] = await listInEveryFormat(page, 'flow-list', 'automatizaciones', 1);
    expect(headers).toEqual(['Nombre', 'Última vez', 'Estado']);
    expect(rows).toEqual([[name, null, 'Activa']]);
  } finally {
    await context.close();
  }
});

test('BASE-F85 — the approvals, searched, come down in Excel and PDF, and in the record’s own CSV', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const item = await createItem(context, A, `E2E Aprobaciones ${RUN}`);
    const line = `Línea ${RUN}`;
    expect((await api(context, A, 'POST', '/demo/items/add_line', { id: item.id, text: line, qty: '1' })).status).toBe(200);
    await page.goto(`${A}/employees#approvals`);
    await searchedList(page, 'approvals', line, 1);
    const [headers, ...rows] = await listInEveryFormat(page, 'approvals', 'aprobaciones', 1);
    expect(headers).toEqual(['Acción', 'Cuándo', 'Autorizado por', 'Quién', 'Con', 'Estado']);
    expect(rows).toHaveLength(1);
    expect(rows[0][0]).toContain(line);
    expect(rows[0].slice(4)).toEqual(['Su rol', 'Hecha']);
    // Employees is no entry of the menu: the file takes the platform's name of the screen.
    expect((await listFile(page, 'approvals', 'pdf', 'aprobaciones')).filename).toMatch(/^Empleados-\d{4}-\d{2}-\d{2}\.pdf$/);
    const own = await listFile(page, 'approvals', 'csv', 'aprobaciones');
    expect(own.filename).toBe('approvals.csv');
    const [header, row] = own.bytes.toString('utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
    expect(header).toBe('Cuándo,Acción,Autorizado por,Quién,Con,Estado');
    expect(row).toContain(line);
  } finally {
    await context.close();
  }
});
