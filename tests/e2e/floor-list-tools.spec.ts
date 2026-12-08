// flow: BASE-F138 REPORTS-F09
// The lists of Tables, Kitchen, Tasks, Automations and Printing against the stack: each one downloads whole from its
// table's toolbar, with a status or a type in the screen's words, and «Analyze», the piece of Reports, sits beside
// «Download» at the three sizes and opens a report on the list it sits on.
import { readFileSync } from 'node:fs';

import { expect, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { downloadFrom, pressPiece } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { settledCapture, THREE_SIZES } from './screen';
import { A } from './stack';

const DESK = THREE_SIZES[2];
const NEEDED = ['table', 'kitchen', 'task', 'flow', 'printing', 'reports'];
const turnedOn: string[] = [];
const RUN = stamp();
const STATION = `E2E Plancha ${RUN}`;
const PRINTER = `E2E Caja ${RUN}`;
const TASK = `E2E Tarea ${RUN}`;
const FLOW = `E2E Automatización ${RUN}`;
let flowId = '';

/** Each list of the group: its screen, its table and, for a list the run fills, the words a row of its file carries. */
const LISTS: { path: string; table: string; words?: string[] }[] = [
  { path: '/table/tables', table: 'table-tables' },
  { path: '/table/zones', table: 'table-zones' },
  { path: '/table/sessions', table: 'table-sessions' },
  { path: '/kitchen/tickets', table: 'kitchen-tickets' },
  { path: '/kitchen/stations', table: 'kitchen-stations', words: [STATION, 'Pantalla y papel'] },
  { path: '/kitchen/stations', table: 'kitchen-routing' },
  { path: '/kitchen/history', table: 'kitchen-history' },
  { path: '/task/projects', table: 'task-projects' },
  { path: '/task/tasks', table: 'task-tasks', words: [TASK, 'Alta'] },
  { path: '/flow/automations', table: 'flow-list', words: [FLOW, 'En pausa'] },
  { path: '/printing/printers', table: 'printing-printers', words: [PRINTER, 'Recibo', 'Red'] },
  { path: '/printing/jobs', table: 'printing-jobs' },
  { path: '/printing/devices', table: 'printing-devices' },
];

/** A list of each app, captured once its rows (or its empty state) are painted. */
const SHOWN = [
  ['/table/tables', 'table-tables-row', 'table-tables-empty'],
  ['/kitchen/stations', 'kitchen-stations-row', 'kitchen-stations-empty'],
  ['/task/tasks', 'task-tasks-row', 'task-tasks-empty'],
  ['/flow/automations', 'flow-list-row', 'flow-list-nomatch'],
  ['/printing/printers', 'printing-printers-row', 'printing-printers-empty'],
] as const;

test.beforeAll(async ({ browser }) => {
  const { context } = await localOwner(browser, DESK);
  try {
    await turnOnMissing(context, A, NEEDED, turnedOn);
    expect((await api(context, A, 'POST', '/kitchen/stations', { name: STATION })).status).toBe(201);
    expect((await api(context, A, 'POST', '/printing/printers', { name: PRINTER, kind: 'network', address: '10.0.0.36', usage: 'receipt' })).status).toBe(201);
    expect((await api(context, A, 'POST', '/task/tasks', { title: TASK, priority: 'high' })).status).toBe(201);
    const flow = await api<{ id: string }>(context, A, 'POST', '/flow/flows', {
      name: FLOW,
      trigger: { kind: 'manual' },
      steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: `E2E ${RUN}` } }],
    });
    expect(flow.status, JSON.stringify(flow.data)).toBe(201);
    flowId = flow.data.id;
    expect((await api(context, A, 'POST', '/flow/flows/set_enabled', { id: flowId, enabled: false })).status).toBe(200);
  } finally {
    await context.close();
  }
});

test.afterAll(async ({ browser }) => {
  const { context } = await localOwner(browser, DESK);
  if (flowId) await api(context, A, 'POST', '/flow/flows/delete', { id: flowId });
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('BASE-F138 — every list of Tables, Kitchen, Tasks, Automations and Printing downloads whole, in the screen’s words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    for (const list of LISTS) {
      await page.goto(`${A}${list.path}`);
      await expect(page.locator(`[data-testid="${list.table}-download"]:visible`)).toBeVisible();
      const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
      const downloaded = downloadFrom(page, list.table, 'csv');
      expect((await answered).status(), list.table).toBe(200);
      const path = test.info().outputPath(`${list.table}.csv`);
      await (await downloaded).saveAs(path);
      const lines = readFileSync(path, 'utf8').replace(/^﻿/, '').trim().split('\n');
      expect(lines[0].length, `${list.table}: its headers`).toBeGreaterThan(0);
      const row = lines.find((line) => line.includes(list.words?.[0] ?? '\u0000'));
      for (const word of list.words ?? []) expect(row, `${list.table}: ${word}`).toContain(word);
    }
  } finally {
    await context.close();
  }
});

for (const size of THREE_SIZES) {
  test(`BASE-F138 — the toolbar of a list of each app at ${size.width} px, «Analyze» beside «Download»`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      for (const [path, row, empty] of SHOWN) {
        await page.goto(`${A}${path}`);
        await expect(page.locator(`[data-testid="${row}"]:visible, [data-testid="${empty}"]:visible`).first()).toBeVisible();
        await settledCapture(page, `floor-list-tools-${path.split('/').filter(Boolean).join('-')}-${size.width}`);
      }
      if (size.width < 640) {
        await page.goto(`${A}/kitchen/stations`);
        await page.locator('[data-testid="kitchen-stations-list-actions"]:visible').click();
        await expect(page.locator('[data-testid="kitchen-stations-download-xlsx"]:visible')).toBeVisible();
        await expect(page.locator('ion-popover ion-item', { hasText: 'Analizar' })).toBeVisible();
        await settledCapture(page, `floor-list-tools-kitchen-stations-list-actions-${size.width}`);
        await page.keyboard.press('Escape');
      } else {
        await expect(page.getByRole('button', { name: 'Analizar', exact: true }).first()).toBeVisible();
      }
    } finally {
      await context.close();
    }
  });
}

test('REPORTS-F09 — «Analyze» on the list of tasks opens a report on that list', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    await page.goto(`${A}/task/tasks`);
    await expect(page.locator('[data-testid="task-tasks-row"]:visible').first()).toBeVisible();
    // «Analyze» comes in once the session says Reports is on, a moment after «Download».
    await expect(page.getByRole('button', { name: 'Analizar', exact: true })).toBeVisible();
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, 'task-tasks', 'Analizar');
    const body = (await created).postDataJSON() as { sources: { key: string; name: string }[] };
    expect(body.sources[0]).toMatchObject({ key: 'task.task.list' });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  } finally {
    await context.close();
  }
});
