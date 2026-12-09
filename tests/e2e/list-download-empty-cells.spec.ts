// flow: BASE-F138, ATTENDANCE-F07
// The file of a list says in each cell what its table shows: with the Hub in Spanish, a tip to the pool, of no sale and of
// nobody, downloads as «Al bote» and «Sin asignar», never two empty cells, and the working days carry their «Ubicación»
// in words, where the table paints two marks.
import { expect, type Page, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { api } from './hub-api';
import { downloadFrom } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { testid } from './page-on-view';
import { psql } from './psql';
import { saveSessionForTheSweep } from './login';
import { localOwner } from './reports-local-auth';
import { drawerOff, restoreDrawer } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { A } from './stack';

const DESK = { width: 1280, height: 900 } as const;
const TAG = 'E2ELocation';
const OF_TAG = `member_id in (select id from staff_member where first_name = '${TAG}')`;
const POOL_TIP = 4321;

appsOnForTheFile(['sale', 'tip', 'staff', 'attendance']);

function cleanup(): void {
  psql(
    [
      `delete from attendance_record where ${OF_TAG}`,
      `delete from staff_member where first_name = '${TAG}'`,
      `delete from tip_tip where amount = ${POOL_TIP}`,
    ].join('; '),
  );
}

test.beforeEach(cleanup);
test.afterAll(cleanup);

/** The list `table` at `path`, read: what the spec makes next reaches it live, as it would a person looking at it. */
async function opened(page: Page, path: string, table: string): Promise<void> {
  await page.goto(`${A}${path}`);
  await expect(page.locator(`[data-testid="${table}-row"]:visible, [data-testid="${table}-empty"]:visible`).first()).toBeVisible();
}

/** The rows of `table` downloaded in Excel, each by its headings. */
async function excelOf(page: Page, table: string): Promise<Record<string, unknown>[]> {
  const file = await downloadFrom(page, table, 'xlsx');
  const [{ data }] = await readXlsxFile(await file.path());
  const [headings, ...rows] = data;
  return rows.map((row) => Object.fromEntries(headings.map((heading, at) => [String(heading), row[at]])));
}

test('BASE-F138 — a tip to the pool downloads with the words its table shows, not empty', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    await saveSessionForTheSweep(context);
    await opened(page, '/tip/tips', 'tip-list');
    await drawerOff(context);
    const added = await api(context, A, 'POST', '/tip/tips', { pool: true, amount: POOL_TIP });
    expect(added.status).toBe(201);
    const row = testid(page, 'tip-list-row').filter({ hasText: '43,21' });
    await expect(row).toContainText('Al bote');
    await expect(row).toContainText('Sin asignar');
    const written = (await excelOf(page, 'tip-list')).find((line) => line.Importe === POOL_TIP / 100);
    expect(written).toMatchObject({ Venta: 'Al bote', Para: 'Sin asignar' });
    await capturedAtEachSize(page, 'tip-list-es', 'tip-list-row');
  } finally {
    restoreDrawer();
    await context.close();
  }
});

test('ATTENDANCE-F07 — the downloaded working days carry their location in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    await opened(page, '/attendance/records', 'attendance-records');
    const member = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: TAG, last_name: 'Clock' });
    expect(member.status).toBe(201);
    for (const path of ['/attendance/clock_in', '/attendance/clock_out']) {
      expect((await api(context, A, 'POST', path, { member_id: member.data.id })).status, path).toBe(200);
    }
    psql(`update attendance_record set in_within_radius = true, out_within_radius = false where ${OF_TAG}`);
    await expect(testid(page, 'attendance-records-row').filter({ hasText: TAG }).first()).toBeVisible();
    const written = (await excelOf(page, 'attendance-records')).find((line) => String(line.Persona).startsWith(TAG));
    expect(written).toMatchObject({ Estado: 'Cerrada', Ubicación: 'Entrada dentro del radio del local · Salida fuera del radio del local' });
    await capturedAtEachSize(page, 'attendance-records-es', 'attendance-records-row');
  } finally {
    await context.close();
  }
});
