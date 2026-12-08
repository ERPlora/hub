// flow: BASE-F138 INVENTORY-F16 COMBO-F01 MODIFIER-F01 PRICING-F09 TAX-F01
// «Download» of a list of each catalog app against the stack, in Spanish: the list searched (and Movements filtered by
// type) comes down in Excel, PDF and CSV, the whole list as the server wrote it, with the table's headers and every
// type, status or yes or no in the person's words. Files and captures in DT_TOOLBAR_SHOTS
// (`/tmp/dt-toolbar-catalog-shots` by default).
import { mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import { readSheet } from 'read-excel-file/node';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { downloadFrom, type ListFormat } from './list-tools-helpers';
import { testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { stamp } from './sale-helpers';
import { filterBy } from './service-helpers';
import { A } from './stack';

const SHOTS = process.env.DT_TOOLBAR_SHOTS ?? '/tmp/dt-toolbar-catalog-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
const NEEDED = ['inventory', 'service', 'combo', 'modifier', 'pricing', 'tax'];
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

/** POST to the hub's API as the owner: what it made, or the test fails with the answer. */
async function made<T>(context: BrowserContext, path: string, body: unknown): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect(answer.status, `${path} ${JSON.stringify(answer.data)}`).toBeLessThan(300);
  return answer.data;
}

/** The list of the table `table` at `path` searched for `text`, down to its one row. */
async function searched(page: Page, path: string, table: string, text: string): Promise<void> {
  await page.goto(`${A}${path}`);
  await testid(page, `${table}-search`).locator('input').fill(text);
  await expect(page.locator(`[data-testid="${table}-row"]:visible`)).toHaveCount(1);
}

interface Downloaded {
  /** The rows of the Excel, its headers first. */
  sheet: unknown[][];
  /** The lines of the CSV, its headers first. */
  csv: string[];
}

/** «Download» of the list `table` in Excel, PDF and CSV, each file named after `name` and kept in SHOTS as `file`. */
async function downloadAll(page: Page, table: string, name: string, file: string): Promise<Downloaded> {
  const out: Downloaded = { sheet: [], csv: [] };
  for (const format of ['xlsx', 'pdf', 'csv'] as ListFormat[]) {
    const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
    const downloaded = downloadFrom(page, table, format);
    expect((await answered).status()).toBe(200);
    const received = await downloaded;
    expect(received.suggestedFilename()).toMatch(new RegExp(`^${name}-\\d{4}-\\d{2}-\\d{2}\\.${format}$`));
    const path = join(SHOTS, `${file}.${format}`);
    await received.saveAs(path);
    if (format === 'xlsx') out.sheet = await readSheet(path);
    if (format === 'pdf') expect(readFileSync(path).subarray(0, 4).toString()).toBe('%PDF');
    if (format === 'csv') out.csv = readFileSync(path, 'utf8').replace(/^﻿/, '').trim().split('\n');
  }
  return out;
}

test('INVENTORY-F16 — Movements filtered by type and searched downloads its types in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const run = stamp();
    const product = await createProduct(context, { name: `E2E Movimiento ${run}`, sku: `E2E-MV-${run}` });
    await made(context, '/inventory/stock/receive', { items: [{ product_id: product.id, qty: '3' }] });
    await page.goto(`${A}/inventory/movements`);
    await filterBy(page, 'inventory-movements', 'movement_type', 'Recepción');
    await testid(page, 'inventory-movements-search').locator('input').fill(product.sku);
    await expect(page.locator('[data-testid="inventory-movements-row"]:visible')).toHaveCount(1);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await capture(page, `list-tools-catalog-movements-${size.width}`);
    }
    await page.setViewportSize(SIZES[2]);
    const { sheet, csv } = await downloadAll(page, 'inventory-movements', 'Movimientos', 'movimientos');
    expect(sheet[0]).toEqual(['Fecha', 'Nombre', 'SKU', 'Tipo', 'Cantidad', 'Saldo', 'Motivo', 'Referencia']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1].slice(1, 5)).toEqual([product.name, product.sku, 'Recepción', 3]);
    expect(csv).toHaveLength(2);
  } finally {
    await context.close();
  }
});

test('Services searched downloads its pricing and its status in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const name = `E2E Servicio ${stamp()}`;
    await made(context, '/service/services', { name, price: 2250, duration_minutes: 30, tax_category_key: 'service.generic' });
    await searched(page, '/service/services', 'service-services', name);
    const { sheet } = await downloadAll(page, 'service-services', 'Servicios', 'servicios');
    expect(sheet[0]).toEqual(['Nombre', 'Categoría', 'Tarifa', 'Precio', 'Duración (min)', 'Estado']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1]).toEqual([name, null, 'Precio fijo', 22.5, 30, 'Activo']);
  } finally {
    await context.close();
  }
});

test('COMBO-F01 — Menus searched downloads how each is sold and whether it is on sale in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const name = `E2E Menú ${stamp()}`;
    await made(context, '/combo/combos', { name, price: 1450, supply_kind: 'goods', tax_category_key: 'restaurant.food' });
    await searched(page, '/combo/menus', 'combo-menus', name);
    const { sheet } = await downloadAll(page, 'combo-menus', 'Menús', 'menus');
    expect(sheet[0]).toEqual(['Nombre', 'Precio cerrado', 'Cómo se vende', 'A la venta', 'Orden']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1].slice(0, 4)).toEqual([name, 14.5, 'Para llevar', 'Sí']);
  } finally {
    await context.close();
  }
});

test('MODIFIER-F01 — Modifier groups searched downloads whether each must be chosen in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const name = `E2E Grupo ${stamp()}`;
    await made(context, '/modifier/groups', { name, max_choices: 2 });
    await searched(page, '/modifier/groups', 'modifier-groups', name);
    const { sheet } = await downloadAll(page, 'modifier-groups', 'Suplementos', 'suplementos');
    expect(sheet[0]).toEqual(['Nombre', 'En la comanda', 'Elección', 'Opciones', 'Se aplica a', 'Orden']);
    expect(sheet).toHaveLength(2);
    // No kitchen name of its own: the screen paints the group's name there, the file leaves it empty.
    expect(sheet[1].slice(0, 5)).toEqual([name, null, 'Opcional', 0, 0]);
  } finally {
    await context.close();
  }
});

test('PRICING-F09 — Discount rules searched downloads as its table, with its type and scope in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const code = `E2E-DL-${stamp()}`;
    await made(context, '/pricing/rules', { code, name: `E2E Regla ${code}`, rule_type: 'percent', percent: '10', applies_to: 'all' });
    await searched(page, '/pricing/lists', 'pricing-rules', code);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      await capture(page, `list-tools-catalog-pricing-${size.width}`);
    }
    await page.setViewportSize(SIZES[2]);
    const { sheet } = await downloadAll(page, 'pricing-rules', 'Reglas de descuento', 'reglas-de-descuento');
    expect(sheet[0]).toEqual(['Nombre', 'Código', 'Tipo', 'Se aplica a', 'Prioridad', 'Estado']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1]).toEqual([`E2E Regla ${code}`, code, 'Porcentaje', 'Todo', 100, 'Sí']);
  } finally {
    await context.close();
  }
});

test('TAX-F01 — Tax categories searched downloads its origin in words', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const key = `e2e.dl${stamp()}`.toLowerCase();
    await made(context, '/tax/categories', { key, name: `E2E Descarga ${key}` });
    await searched(page, '/tax/categories', 'tax-categories', key);
    const { sheet } = await downloadAll(page, 'tax-categories', 'Categorías', 'categorias-fiscales');
    expect(sheet[0]).toEqual(['Nombre', 'Clave', 'Descripción', 'Origen', 'Activa', 'Tipo vigente']);
    expect(sheet).toHaveLength(2);
    expect(sheet[1].slice(1, 5)).toEqual([key, null, 'Propia', 'Sí']);
  } finally {
    await context.close();
  }
});
