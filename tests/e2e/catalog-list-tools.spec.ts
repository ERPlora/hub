// flow: BASE-F138 REPORTS-F09 INVENTORY-F16 MODIFIER-F01 PRICING-F01 PRICING-F09 SERVICE-F04 SERVICE-F07 SERVICE-F13 TAX-F01 TAX-F03 TAX-F13
// The tools of the catalog apps' lists against the stack: every list offers «Download» and, with Reports on, «Analyze»
// at the three sizes (on a phone, in «List actions»); each downloads its whole list with the table's headers in Spanish
// and the name of its screen, or of its own title where a screen holds two lists; a type or a status is written in the
// words of the screen, never its code; and «Analyze» on Services opens a report on that list. Captures at the three
// sizes in CATALOG_TOOLS_SHOTS (`/tmp/catalog-list-tools-shots` by default).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Browser, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { createProduct, stamp } from './inventory-helpers';
import { downloadFrom, type ListFormat, pressPiece } from './list-tools-helpers';
import { testid } from './page-on-view';
import { cleanPricing, newList, newRule, search } from './pricing-helpers';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const SHOTS = process.env.CATALOG_TOOLS_SHOTS ?? '/tmp/catalog-list-tools-shots';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
const NEEDED = ['inventory', 'modifier', 'pricing', 'service', 'tax', 'reports'];
const turnedOn: string[] = [];

/** A list of the catalog apps: its screen, its table, its read, the name its file takes and its first header. */
interface CatalogList {
  path: string;
  table: string;
  operation: string;
  name: string;
  header: string;
}

const LISTS: readonly CatalogList[] = [
  { path: '/inventory/movements', table: 'inventory-movements', operation: 'inventory.movement.list', name: 'Movimientos', header: 'Fecha' },
  { path: '/modifier/groups', table: 'modifier-groups', operation: 'modifier.group.list', name: 'Suplementos', header: 'Nombre' },
  { path: '/pricing/lists', table: 'pricing-lists', operation: 'pricing.price_list.list', name: 'Listas de precios', header: 'Nombre' },
  { path: '/pricing/lists', table: 'pricing-rules', operation: 'pricing.rule.list', name: 'Reglas de descuento', header: 'Nombre' },
  { path: '/service/services', table: 'service-services', operation: 'service.service.list', name: 'Servicios', header: 'Nombre' },
  { path: '/service/categories', table: 'service-categories', operation: 'service.category.list', name: 'Categorías', header: 'Nombre' },
  { path: '/service/packages', table: 'service-packages', operation: 'service.package.list', name: 'Bonos y paquetes', header: 'Nombre' },
  { path: '/tax/categories', table: 'tax-categories', operation: 'tax.category.list', name: 'Categorías', header: 'Nombre' },
  { path: '/tax/rules', table: 'tax-rules', operation: 'tax.rule.list', name: 'Reglas', header: 'Categoría' },
  { path: '/tax/aliases', table: 'tax-aliases', operation: 'tax.alias.list', name: 'Alias', header: 'Alias' },
];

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
  writeFileSync(join(SHOTS, `${name}.png`), await capture(page, `catalog-list-tools-${name}`));
}

/** The owner's page in Spanish at `size`. */
async function spanish(browser: Browser, size: (typeof SIZES)[number]): Promise<Page> {
  return (await localOwner(browser, size, { language: 'es' })).page;
}

/** The screen of `list` on `page`, the tools of its table on view: their own buttons or «List actions». */
async function openList(page: Page, list: CatalogList): Promise<void> {
  await page.goto(`${A}${list.path}`);
  const tools = page.locator(`[data-testid="${list.table}-download"]:visible, [data-testid="${list.table}-list-actions"]:visible`);
  await expect(tools.first()).toBeVisible();
}

/** «Download» of `list` in `format`: the request the server answered and the file the browser saved, as lines. */
async function downloaded(page: Page, list: CatalogList, format: ListFormat): Promise<{ params: Record<string, unknown>; path: string }> {
  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
  const file = await downloadFrom(page, list.table, format);
  const response = await answered;
  expect(response.status(), `${list.table} ${format}`).toBe(200);
  const url = new URL(response.url());
  expect(url.searchParams.get('operation')).toBe(list.operation);
  expect(file.suggestedFilename()).toMatch(new RegExp(`^${list.name}-\\d{4}-\\d{2}-\\d{2}\\.${format}$`));
  const path = join(SHOTS, `${list.table}.${format}`);
  await file.saveAs(path);
  return { params: JSON.parse(url.searchParams.get('params') ?? '{}') as Record<string, unknown>, path };
}

/** The lines of a downloaded CSV, without the mark Excel reads its accents by. */
const csvLines = (path: string): string[] => readFileSync(path, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);

/** The rows of a downloaded CSV, each its cells: a quoted cell keeps its commas, and a doubled quote is one. */
function csvRows(path: string): string[][] {
  return csvLines(path).map((line) =>
    [...line.matchAll(/(?:^|,)("(?:[^"]|"")*"|[^,]*)/g)].map(([, cell]) => cell.replace(/^"|"$/g, '').replaceAll('""', '"')),
  );
}

for (const size of SIZES) {
  test(`BASE-F138 REPORTS-F09 — every catalog list offers «Download» and «Analyze» at ${size.width}`, async ({ browser }) => {
    const page = await spanish(browser, size);
    try {
      for (const list of LISTS) {
        await openList(page, list);
        const own = page.locator(`[data-testid="${list.table}-download"]:visible`);
        if (await own.count()) {
          await expect(own).toBeEnabled();
          await expect(page.getByRole('button', { name: 'Analizar', exact: true }).first()).toBeVisible();
        } else {
          await testid(page, `${list.table}-list-actions`).click();
          await expect(page.locator(`[data-testid="${list.table}-download-xlsx"]:visible`)).toBeVisible();
          await expect(page.locator('ion-popover ion-item', { hasText: 'Analizar' })).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(page.locator(`[data-testid="${list.table}-download-xlsx"]:visible`)).toHaveCount(0);
        }
        await captured(page, `${list.table}-${size.width}`);
      }
    } finally {
      await page.context().close();
    }
  });
}

test('BASE-F138 — every catalog list downloads in CSV with the headers of its table and the name of its list', async ({ browser }) => {
  const page = await spanish(browser, SIZES[2]);
  try {
    for (const list of LISTS) {
      await openList(page, list);
      const { path } = await downloaded(page, list, 'csv');
      expect(csvRows(path)[0][0]).toBe(list.header);
    }
  } finally {
    await page.context().close();
  }
});

test('INVENTORY-F16 — Movements searched downloads in Excel, PDF and CSV, each type in Spanish words', async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  const run = stamp();
  const product = await createProduct(context, { name: `E2E Movimiento ${run}`, sku: `E2E-MOV-${run}`, initial_stock: '5' });
  await context.close();
  const movements = LISTS[0];
  const page = await spanish(browser, SIZES[2]);
  try {
    await openList(page, movements);
    await testid(page, 'inventory-movements-search').locator('input').fill(product.sku);
    await expect(page.locator('[data-testid="inventory-movements-row"]:visible')).toHaveCount(1);
    for (const format of ['xlsx', 'pdf', 'csv'] as const) {
      const { params, path } = await downloaded(page, movements, format);
      expect(params).toMatchObject({ search: product.sku });
      const bytes = readFileSync(path);
      if (format === 'xlsx') expect(bytes.subarray(0, 2).toString()).toBe('PK');
      if (format === 'pdf') expect(bytes.subarray(0, 4).toString()).toBe('%PDF');
    }
    const lines = csvLines(join(SHOTS, 'inventory-movements.csv'));
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain(product.sku);
    expect(lines[1]).toContain('Inicial');
    expect(lines[1]).not.toContain('initial');
  } finally {
    await page.context().close();
  }
});

test('PRICING-F01 PRICING-F09 — each list of Price Lists downloads its Status in Spanish words', async ({ browser }) => {
  const page = await spanish(browser, SIZES[2]);
  const run = stamp();
  try {
    const made = [
      { list: LISTS[2], named: await newList(page, run, 'DL') },
      { list: LISTS[3], named: await newRule(page, run, 'DL', { rule_type: 'percent', percent: '10' }) },
    ];
    for (const { list, named } of made) {
      await openList(page, list);
      await search(page, list.table, named.code);
      await expect(page.locator(`[data-testid="${list.table}-row"]:visible`)).toHaveCount(1);
      const { path } = await downloaded(page, list, 'csv');
      const [header, ...rows] = csvRows(path);
      expect(rows).toHaveLength(1);
      expect(rows[0][header.indexOf('Nombre')]).toBe(named.name);
      expect(rows[0][header.indexOf('Estado')]).toBe('Activa');
    }
  } finally {
    await page.context().close();
    cleanPricing();
  }
});

test('REPORTS-F09 — «Analyze» on Services opens a report on that list', async ({ browser }) => {
  const services = LISTS[4];
  const page = await spanish(browser, SIZES[2]);
  try {
    await openList(page, services);
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, services.table, 'Analizar');
    const body = (await created).postDataJSON() as { sources: { key: string; name: string }[] };
    expect(body.sources[0]).toMatchObject({ key: services.operation, name: services.name });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
    await expect(page.locator('.notebook__chips')).toContainText(services.name);
  } finally {
    await page.context().close();
  }
});
