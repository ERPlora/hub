// flow: BASE-F138
// «Download» of Redsys › Online payments against the stack: three payments of the run (a receipt to print, a printed one
// and an unconfirmed one without a sale), searched down to those, downloaded in Excel, PDF and CSV, the Excel read back
// with its headings, its statuses and its receipt in Spanish, as the screen says them, and nothing where the screen says
// «—». The files stay in DT_TOOLBAR_SHOTS (`/tmp/dt-toolbar-hub-shots` by default) to be opened.
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';
import readXlsxFile from 'read-excel-file/node';

import { downloadFrom } from './list-tools-helpers';
import { appsOnForTheFile } from './local-owner-apps';
import { testid } from './page-on-view';
import { psql } from './psql';
import { forgetPayments, insertPayment } from './redsys-payments';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const DESK = { width: 1280, height: 900 } as const;
/** The run's three order numbers in Redsys's portal: twelve digits, unique to the run. */
const RUN = String(Date.now()).slice(-9);
const TO_PRINT = `310${RUN}`;
const PRINTED = `320${RUN}`;
const UNCONFIRMED = `330${RUN}`;

appsOnForTheFile(['redsys']);

test.beforeAll(() => {
  mkdirSync(SHOTS, { recursive: true });
  forgetPayments([TO_PRINT, PRINTED, UNCONFIRMED]);
  for (const [order, pending] of [[TO_PRINT, true], [PRINTED, false]] as const) {
    psql(`update redsys_payment set sale_id = gen_random_uuid() where id = '${insertPayment(order, 'paid', pending)}'`);
  }
  insertPayment(UNCONFIRMED, 'unconfirmed', false);
});
test.afterAll(() => forgetPayments([TO_PRINT, PRINTED, UNCONFIRMED]));

test('BASE-F138 — Online payments downloads its list with the receipt as the screen says it', async ({ browser }) => {
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  try {
    await page.goto(`${A}/redsys/payments`);
    await testid(page, 'redsys-payments-search').locator('input').fill(RUN);
    await expect(page.locator('[data-testid="redsys-payments-row"]:visible')).toHaveCount(3);

    const sheet: unknown[][] = [];
    for (const format of ['xlsx', 'pdf', 'csv'] as const) {
      const path = join(SHOTS, `pagos-online.${format}`);
      await (await downloadFrom(page, 'redsys-payments', format)).saveAs(path);
      const bytes = readFileSync(path);
      if (format === 'pdf') expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
      if (format === 'csv') expect(bytes.toString('utf8').replace(/^﻿/, '').trim().split('\n')).toHaveLength(4);
      if (format === 'xlsx') sheet.push(...(await readXlsxFile(bytes))[0].data);
    }
    const [heading, ...rows] = sheet;
    expect(heading).toEqual(['Cuándo', 'Cuenta', 'Importe', 'Devuelto', 'Pedido', 'Estado', 'Tique']);
    const byOrder = Object.fromEntries(rows.map((row) => [String(row[4]), [row[5], row[6] ?? null]]));
    expect(byOrder).toEqual({
      [TO_PRINT]: ['Pagado', 'Por imprimir'],
      [PRINTED]: ['Pagado', 'Impreso'],
      [UNCONFIRMED]: ['Sin confirmar', null],
    });
  } finally {
    await context.close();
  }
});
