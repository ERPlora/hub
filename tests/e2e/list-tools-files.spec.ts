// flow: BASE-F138 BASE-F85 DEMO-F01 REPORTS-F07 FLOW-F02
// «Download» of the lists of Demo, Reports, Automations and Employees › Approvals against the stack, in Spanish: each
// list, searched down to what this run made, comes down in Excel, PDF and CSV, the Excel read back with the table's
// headers and every status in the screen's words; the CSV of Approvals is the record's own. On Employees and System
// each tab's list is named after itself, not after the screen. The files stay in DT_TOOLBAR_SHOTS (`list-files.ts`).
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { createItem } from './demo-items';
import { deleteFlowsNamed, manualFlow } from './flow-helpers';
import { api } from './hub-api';
import { datedName, listInEveryFormat } from './list-files';
import { DESK, downloadFrom } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { saveSessionForTheSweep } from './login';
import { testid, THREE_SIZES } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const MADE = `E2E Descarga ${RUN}`;

appsOnForTheFile(['demo', 'reports', 'task', 'flow']);
test.afterAll(() => deleteFlowsNamed(MADE));

/** The table `table` searched for `words`, until it shows `rows` rows. */
async function searched(page: Page, table: string, words: string, rows: number): Promise<void> {
  await testid(page, `${table}-search`).locator('input').fill(words);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(rows);
}

test('DEMO-F01 — the items, searched, come down with their headers and their status in Spanish', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    await createItem(context, A, MADE);
    await page.goto(`${A}/demo/items`);
    await searched(page, 'demo-items', MADE, 1);
    const { sheet, names } = await listInEveryFormat(page, 'demo-items', 'demo');
    expect(names.xlsx).toMatch(datedName('Elementos', 'xlsx'));
    expect(sheet[0]).toEqual(['Nombre', 'Estado', 'Líneas', 'Actualizado']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1].slice(0, 3)).toEqual([MADE, 'Abierto', 0]);
    expect(sheet[1][3]).toBeInstanceOf(Date);
  } finally {
    await context.close();
  }
});

test('REPORTS-F07 — the saved reports, searched, come down with their headers in Spanish', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
    expect(created.status).toBe(201);
    expect((await api(context, A, 'POST', '/reports/reports/save', { id: created.data.id, title: MADE })).status).toBe(200);
    await page.goto(`${A}/reports/reports`);
    await searched(page, 'reports-list', MADE, 1);
    const { sheet } = await listInEveryFormat(page, 'reports-list', 'informes');
    expect(sheet[0]).toEqual(['Informe', 'Cambiado', 'Guardado por', 'Bloques', 'Calculado']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1][0]).toBe(MADE);
  } finally {
    await context.close();
  }
});

test('FLOW-F02 — the automations, searched, come down with their state in the words of their row, «Sin terminar» too', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    await manualFlow(context, `${MADE} activa`, [], []);
    const step = { id: 's1', kind: 'command', operation: 'task.task.create', params: { title: MADE } };
    await manualFlow(context, `${MADE} a medias`, [step], []);
    await page.goto(`${A}/flow/automations`);
    await searched(page, 'flow-list', MADE, 2);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await capture(page, `list-tools-files-automations-${size.label}`);
    }
    await page.setViewportSize(DESK);
    const { sheet, names } = await listInEveryFormat(page, 'flow-list', 'automatizaciones');
    expect(names.pdf).toMatch(datedName('Automatizaciones', 'pdf'));
    const [headers, ...rows] = sheet;
    expect(headers).toEqual(['Nombre', 'Última vez', 'Estado']);
    expect(rows.map((row) => [row[0], row[2]]).sort()).toEqual([
      [`${MADE} a medias`, 'Sin terminar'],
      [`${MADE} activa`, 'Activa'],
    ]);
  } finally {
    await context.close();
  }
});

test('BASE-F85 — the approvals, searched, come down in Excel and PDF named after their tab, and in the record’s own CSV', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    const item = await createItem(context, A, `${MADE} aprobaciones`);
    const line = `Línea ${RUN}`;
    expect((await api(context, A, 'POST', '/demo/items/add_line', { id: item.id, text: line, qty: '1' })).status).toBe(200);
    await page.goto(`${A}/employees#approvals`);
    await searched(page, 'approvals', line, 1);
    const { sheet, csv, names } = await listInEveryFormat(page, 'approvals', 'aprobaciones');
    expect(names.xlsx).toMatch(datedName('Aprobaciones', 'xlsx'));
    expect(names.pdf).toMatch(datedName('Aprobaciones', 'pdf'));
    expect(names.csv).toBe('approvals.csv');
    expect(sheet[0]).toEqual(['Acción', 'Cuándo', 'Autorizado por', 'Quién', 'Con', 'Estado']);
    expect(sheet).toHaveLength(2);
    expect(String(sheet[1][0])).toContain(line);
    expect(sheet[1].slice(4)).toEqual(['Su rol', 'Hecha']);
    expect(csv[0]).toBe('Cuándo,Acción,Autorizado por,Quién,Con,Estado');
    expect(csv[1]).toContain(line);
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
    await saveSessionForTheSweep(context);
    for (const tab of TABS) {
      await page.goto(`${A}${tab.path}`);
      const title = page.locator(`[data-testid="${tab.table}"] .data-table__title:visible`);
      await expect(title).toHaveText(tab.list);
      for (const size of THREE_SIZES) {
        await page.setViewportSize(size);
        await capture(page, `list-tools-files-${tab.table}-${size.label}`);
      }
      await page.setViewportSize(DESK);
      expect((await downloadFrom(page, tab.table, 'xlsx')).suggestedFilename()).toMatch(datedName(tab.list, 'xlsx'));
    }
  } finally {
    await context.close();
  }
});
