// flow: BASE-F138 BASE-F85 DEMO-F01 REPORTS-F07 FLOW-F02
// «Download» of the lists of Demo, Reports, Automations and Employees › Approvals against the stack: each list,
// searched down to what this run made, comes down in Excel, PDF and CSV, the Excel with the table's headers in Spanish
// and its statuses in words; the CSV of Approvals is the record's own. On Employees and System each tab's list comes
// down named after itself, as its table is titled. The files are kept in `LIST_FILES` (`list-tools-helpers.ts`) to be
// opened by hand.
import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { createItem } from './demo-items';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { api } from './hub-api';
import { listFile, listInEveryFormat, searchedList } from './list-files';
import { capture } from './captures';
import { DESK, downloadFrom } from './list-tools-helpers';
import { THREE_SIZES } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';

const NEEDED = ['demo', 'reports', 'task', 'flow'];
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

test('FLOW-F02 — the automations, searched, come down with their headers, how each last ran and their state in Spanish, «Sin terminar» too', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const name = `E2E Descarga ${RUN}`;
    const id = await manualFlow(context, name, [], []);
    // Run once: its row paints how it ended beside when, and the file says both, each in its column.
    const ran = await api<{ status: string }>(context, A, 'POST', '/flow/flows/run', { id });
    expect(ran.status, JSON.stringify(ran.data)).toBe(200);
    expect(ran.data.status).toBe('succeeded');
    // On, but without the permission its step asks for: it does nothing yet, and its row says so.
    const step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: name } };
    await manualFlow(context, `${name} a medias`, [step], []);
    await page.goto(`${A}/flow/automations`);
    await searchedList(page, 'flow-list', name, 2);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await capture(page, `list-tools-base-automations-${size.label}`);
    }
    await page.setViewportSize(DESK);
    const [headers, ...rows] = await listInEveryFormat(page, 'flow-list', 'automatizaciones', 2);
    expect(headers).toEqual(['Nombre', 'Arranca', 'Última vez', 'Último resultado', 'Estado']);
    const [done, unfinished] = rows.sort((one, other) => String(one[0]).localeCompare(String(other[0])));
    expect(done[2]).toBeInstanceOf(Date);
    expect([done[0], done[1], done[3], done[4]]).toEqual([name, 'Solo cuando pulses Ejecutar', 'Terminó bien', 'Activa']);
    expect(unfinished).toEqual([`${name} a medias`, 'Solo cuando pulses Ejecutar', 'No se ha ejecutado nunca', null, 'Sin terminar']);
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
    // Named after its tab, not after Employees.
    expect((await listFile(page, 'approvals', 'pdf', 'aprobaciones')).filename).toMatch(/^Aprobaciones-\d{4}-\d{2}-\d{2}\.pdf$/);
    const own = await listFile(page, 'approvals', 'csv', 'aprobaciones');
    expect(own.filename).toBe('aprobaciones.csv');
    const [header, row] = own.bytes.toString('utf8').replace(/^﻿/, '').trim().split(/\r?\n/);
    expect(header).toBe('Cuándo,Acción,Autorizado por,Quién,Con,Estado');
    expect(row).toContain(line);
  } finally {
    await context.close();
  }
});

const TABS = [
  { path: '/employees#personal', table: 'people', list: 'Personal' },
  { path: '/employees#roles', table: 'roles', list: 'Roles' },
  { path: '/system#events', table: 'failed-events', list: 'Eventos caídos' },
  { path: '/system#logs', table: 'system-log', list: 'Registro de eventos' },
];

test('BASE-F138 — on Employees and System each tab’s list comes down named after itself, as its table is titled', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    for (const tab of TABS) {
      await page.goto(`${A}${tab.path}`);
      await expect(page.getByRole('heading', { name: tab.list, exact: true })).toHaveCount(1);
      for (const size of THREE_SIZES) {
        await page.setViewportSize(size);
        // Its count beside the title comes with its rows: the capture is of the list, not of it loading.
        await expect(page.locator('.data-table__title-count:visible')).toHaveCount(1);
        await capture(page, `list-tools-base-${tab.table}-${size.label}`);
      }
      await page.setViewportSize(DESK);
      expect((await downloadFrom(page, tab.table, 'xlsx')).suggestedFilename()).toMatch(new RegExp(`^${tab.list}-\\d{4}-\\d{2}-\\d{2}\\.xlsx$`));
    }
  } finally {
    await context.close();
  }
});
