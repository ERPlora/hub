// flow: BASE-F138 REPORTS-F09
// The lists of Customers, Invoicing, VeriFactu and Expenses against the stack, as the owner: each offers «Download» and
// «Analyze» on its table's toolbar at the three sizes (on a phone, inside «List actions»); Series downloads its CSV with
// each series' type in the words of the screen, not its code; and «Analyze» on Groups opens a report on that list.
// Captures at the three sizes in DT_TOOLBAR_SHOTS (`/tmp/dt-toolbar-hub-shots` by default).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { cleanInvoices, readyToInvoice } from './invoice-helpers';
import { downloadFrom, pressPiece } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
const NEEDED = ['customer', 'invoice', 'verifactu', 'expense', 'reports'];
const LISTS = [
  { path: '/customer/groups', table: 'customer-groups' },
  { path: '/customer/tags', table: 'customer-tags' },
  { path: '/customer/fields', table: 'customer-fields' },
  { path: '/invoice/quotes', table: 'quote-list' },
  { path: '/invoice/series', table: 'invoice-series' },
  { path: '/verifactu/records', table: 'verifactu-records' },
  { path: '/verifactu/contingency', table: 'verifactu-queue' },
  { path: '/verifactu/events', table: 'verifactu-events' },
  { path: '/verifactu/recovery', table: 'verifactu-recovery-aeat' },
  { path: '/expense/expenses', table: 'expense-table' },
  { path: '/expense/suppliers', table: 'expense-suppliers-table' },
] as const;
const turnedOn: string[] = [];
/** Whether a test made a series: `cleanInvoices` then removes it, with the snapshot `readyToInvoice` took. */
let invoiced = false;

test.beforeAll(async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  if (invoiced) cleanInvoices();
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The capture `name` of `page` once still (`capture`), kept in SHOTS too. */
async function captured(page: Page, name: string): Promise<void> {
  writeFileSync(join(SHOTS, `${name}.png`), await capture(page, `list-tools-documents-${name}`));
}

/** The toolbar of `table` as it is at this size: «Download» and «Analyze» each with its button, or both inside «List
 *  actions» where the tools fold. */
async function expectTools(page: Page, table: string): Promise<void> {
  const own = page.locator(`[data-testid="${table}-download"]:visible`);
  const folded = page.locator(`[data-testid="${table}-list-actions"]:visible`);
  await expect(own.or(folded)).toBeVisible();
  if (await own.count()) {
    await expect(page.getByRole('button', { name: 'Analizar', exact: true })).toBeVisible();
    return;
  }
  await folded.click();
  await expect(page.locator(`[data-testid="${table}-download-xlsx"]:visible`)).toBeVisible();
  await expect(page.locator('ion-popover ion-item', { hasText: 'Analizar' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator(`[data-testid="${table}-download-xlsx"]:visible`)).toHaveCount(0);
}

test('BASE-F138 — every list of Customers, Invoicing, VeriFactu and Expenses offers «Download» and «Analyze»', async ({ browser }) => {
  test.setTimeout(LISTS.length * 45_000);
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    for (const list of LISTS) {
      await page.setViewportSize(SIZES[2]);
      await page.goto(`${A}${list.path}`);
      for (const size of SIZES) {
        await page.setViewportSize(size);
        await expectTools(page, list.table);
        await captured(page, `${list.table}-${size.width}`);
      }
    }
  } finally {
    await context.close();
  }
});

test('BASE-F138 — Series downloads each series with its type in the words of the screen', async ({ browser }) => {
  const ready = await readyToInvoice(browser);
  invoiced = true;
  const code = `E2EDL${stamp()}`.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20);
  const created = await api(ready, A, 'POST', '/invoice/series', { code, invoice_type: 'F2', year: new Date().getFullYear(), name: 'e2e descarga' });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  await ready.close();
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    await page.goto(`${A}/invoice/series`);
    await page.locator('[data-testid="invoice-series-search"] input').fill(code);
    await expect(page.locator('[data-testid="invoice-series-row"]:visible')).toHaveCount(1);
    const file = await downloadFrom(page, 'invoice-series', 'csv');
    const path = join(SHOTS, 'series.csv');
    await file.saveAs(path);
    const lines = readFileSync(path, 'utf8').replace(/^﻿/, '').trim().split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(code);
    expect(lines[1]).toContain('Tique (F2)');
    expect(file.suggestedFilename()).toMatch(/^Series-\d{4}-\d{2}-\d{2}\.csv$/);
  } finally {
    await context.close();
  }
});

test('REPORTS-F09 — «Analyze» on Groups opens a report on that list', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  const group = await api<{ id: string }>(context, A, 'POST', '/customer/groups', { name: `E2E Análisis ${stamp()}` });
  expect(group.status, JSON.stringify(group.data)).toBe(201);
  try {
    await page.goto(`${A}/customer/groups`);
    await expect(page.locator('[data-testid="customer-groups-row"]:visible').first()).toBeVisible();
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, 'customer-groups', 'Analizar');
    const body = (await created).postDataJSON() as { sources: { key: string; name: string }[] };
    expect(body.sources[0]).toMatchObject({ key: 'customer.group.list', name: 'Grupos' });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  } finally {
    await api(context, A, 'POST', '/customer/groups/delete', { id: group.data.id });
    await context.close();
  }
});
