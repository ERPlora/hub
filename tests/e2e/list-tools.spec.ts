// flow: BASE-F138 INVENTORY-F09 REPORTS-F09
// The tools of every list's toolbar against the stack: «Download» of Sales with a search set, in Excel, PDF and CSV,
// each the whole list as the server wrote it; «Download» of Categories pressed again while its last menu is still
// closing; «Import» of Products reading an Excel; and «Analyze», the piece of Reports, on Categories (a list that is
// none of Reports' own sources) while Reports is on, and gone once it is off.
// Captures at the three sizes in DT_TOOLBAR_SHOTS (`/tmp/dt-toolbar-hub-shots` by default).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { testid } from './page-on-view';
import { HUB_DIR } from './paths';
import { downloadFrom, importInto, type ListFormat, pressPiece } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { chargeByApi, stamp } from './sale-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-hub-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
const NEEDED = ['inventory', 'sale', 'reports'];
const turnedOn: string[] = [];

test.beforeAll(async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** The capture `name` of `page` once still (`capture`), kept in SHOTS too. */
async function captured(page: Page, name: string): Promise<void> {
  writeFileSync(join(SHOTS, `${name}.png`), await capture(page, `list-tools-${name}`));
}

/** A sale of `sku` charged by card, its number. */
async function sold(page: Page, sku: string): Promise<string> {
  return (await chargeByApi(page.context(), { lines: [{ product: sku, quantity: '2' }], payments: [{ method: 'card' }] })).number;
}

test('BASE-F138 — Sales with a search set downloads the whole list in Excel, PDF and CSV', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const run = stamp();
    const product = await createProduct(context, { name: `E2E Descarga ${run}`, sku: `E2E-DL-${run}` });
    const wanted = await sold(page, product.sku);
    await sold(page, product.sku);
    await page.goto(`${A}/sale/sales`);
    await testid(page, 'sales-table-search').locator('input').fill(wanted);
    await expect(page.locator('[data-testid="sales-table-row"]:visible')).toHaveCount(1);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await captured(page, `sales-searched-${size.width}`);
    }
    await page.setViewportSize(SIZES[2]);
    for (const format of ['xlsx', 'pdf', 'csv'] as const) {
      const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
      const downloaded = downloadFrom(page, 'sales-table', format);
      const response = await answered;
      expect(response.status()).toBe(200);
      expect(JSON.parse(new URL(response.url()).searchParams.get('params') ?? '{}')).toMatchObject({ search: wanted });
      const file = await downloaded;
      const path = join(SHOTS, `ventas.${format}`);
      await file.saveAs(path);
      const bytes = readFileSync(path);
      if (format === 'xlsx') expect(bytes.subarray(0, 2).toString()).toBe('PK');
      if (format === 'pdf') expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
      if (format === 'csv') {
        const lines = bytes.toString('utf8').replace(/^﻿/, '').trim().split('\n');
        expect(lines).toHaveLength(2);
        expect(lines[1]).toContain(wanted);
      }
      expect(file.suggestedFilename()).toMatch(new RegExp(`^Ventas-\\d{4}-\\d{2}-\\d{2}\\.${format}$`));
    }
  } finally {
    await context.close();
  }
});

/** An Excel of products as a person writes it: one sheet, a header and one product per row. */
function productsExcel(sku: string, name: string): string {
  const path = join(SHOTS, `productos-${sku}.xlsx`);
  const python = [
    'import sys, xlsxwriter',
    'book = xlsxwriter.Workbook(sys.argv[1])',
    'sheet = book.add_worksheet("Productos")',
    'sheet.write_row(0, 0, ["Nombre", "Código", "Precio", "IVA"])',
    'sheet.write_row(1, 0, [sys.argv[2], sys.argv[3], 2.5, "product.generic"])',
    'book.close()',
  ].join('\n');
  execFileSync('uv', ['run', 'python', '-c', python, path, name, sku], { cwd: HUB_DIR });
  return path;
}

test('INVENTORY-F09 — Products imports an Excel through the table’s «Import»', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const run = stamp();
    const sku = `E2E-XLS-${run}`;
    await page.goto(`${A}/inventory/products`);
    await importInto(page, 'inventory-products', productsExcel(sku, `E2E Excel ${run}`));
    const preview = page.locator('ion-modal[data-testid="inventory-import-preview"]');
    await expect(preview).toBeVisible();
    await expect(preview.locator('[data-testid=inventory-import-preview-submit]')).toHaveText(/Importar 1 producto/);
    await captured(page, 'inventory-import-excel-1280');
    await preview.locator('[data-testid=inventory-import-preview-submit]').click();
    await expect.poll(async () => (await api<{ price: number }>(context, A, 'GET', `/inventory/products/detail?product=${sku}`)).data.price).toBe(250);
  } finally {
    await context.close();
  }
});

/** Categories at `size`, with its toolbar captured as `name`. */
async function categoriesAt(browser: Browser, size: (typeof SIZES)[number], name: string): Promise<Page> {
  const { page } = await localOwner(browser, size, { language: 'es' });
  await page.goto(`${A}/inventory/categories`);
  await expect(page.locator('[data-testid="inventory-categories-row"]:visible').first()).toBeVisible();
  await captured(page, `${name}-${size.width}`);
  return page;
}

/** Settles once the next menu of `page` has finished opening: a tap outside while it is still appearing does not
 *  close it. */
function menuOpened(page: Page): Promise<void> {
  return page.evaluate(() => new Promise<void>((done) => document.addEventListener('ionPopoverDidPresent', () => done(), { once: true })));
}

test('BASE-F138 — «Download» pressed again at once, after a format or a tap outside, opens and stays open', async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  try {
    await api(context, A, 'POST', '/inventory/categories', { name: `E2E Lista ${stamp()}` });
    const page = await categoriesAt(browser, SIZES[2], 'categories-download-again');
    const opener = page.locator('[data-testid="inventory-categories-download"]:visible');
    const item = (format: ListFormat) => page.locator(`[data-testid="inventory-categories-download-${format}"]:visible`);
    const received: string[] = [];
    page.on('download', (file) => received.push(file.suggestedFilename().split('.').at(-1) ?? ''));

    await opener.click();
    await item('csv').click();
    await opener.click();
    await item('xlsx').click();
    await expect.poll(() => received.toSorted()).toEqual(['csv', 'xlsx']);

    const opened = menuOpened(page);
    await opener.click();
    await opened;
    await page.mouse.click(SIZES[2].width / 2, 30);
    await opener.click();
    await item('pdf').click();
    await expect.poll(() => received.toSorted()).toEqual(['csv', 'pdf', 'xlsx']);
    await page.context().close();
  } finally {
    await context.close();
  }
});

test('REPORTS-F09 — «Analyze» on Categories opens a report on that list; with Reports off it is not there', async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  try {
    await api(context, A, 'POST', '/inventory/categories', { name: `E2E Lista ${stamp()}` });
    for (const size of SIZES) {
      const page = await categoriesAt(browser, size, 'categories-toolbar');
      if (size.width === 390) {
        await testid(page, 'inventory-categories-list-actions').click();
        await expect(page.locator('[data-testid="inventory-categories-download-xlsx"]:visible')).toBeVisible();
        await expect(page.locator('ion-popover ion-item', { hasText: 'Analizar' })).toBeVisible();
        await captured(page, `categories-list-actions-${size.width}`);
        await page.keyboard.press('Escape');
      }
      await page.context().close();
    }
    const page = await categoriesAt(browser, SIZES[2], 'categories-analyze');
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, 'inventory-categories', 'Analizar');
    const body = (await created).postDataJSON() as { sources: { key: string; name: string }[] };
    expect(body.sources[0]).toMatchObject({ key: 'inventory.category.list', name: 'Categorías' });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
    await expect(page.locator('.notebook__chips')).toContainText('Categorías');
    await page.context().close();

    const off = await api(context, A, 'POST', '/apps/disable', { app: 'reports' });
    expect(off.status).toBe(200);
    try {
      const without = await categoriesAt(browser, SIZES[2], 'categories-without-reports');
      await expect(without.locator('[data-testid="inventory-categories-download"]:visible')).toBeVisible();
      await expect(without.getByRole('button', { name: 'Analizar', exact: true })).toHaveCount(0);
      await without.context().close();
    } finally {
      await turnOn(context, A, 'reports');
    }
  } finally {
    await context.close();
  }
});
