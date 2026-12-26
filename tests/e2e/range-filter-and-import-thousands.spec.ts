// flow: INVENTORY-F09, and the duration filter of the Services list
// A figure written with the thousands of the person's language is that figure in a list's range filter and in a
// product file, never another. In Services, the duration filter «1.000»–«2.000» in Spanish, or «1,000»–«2,000» in
// English, keeps the service of 1200 minutes and leaves out the one of 60; in English «1,000» used to be refused as no
// whole number. In Inventory, a product file whose Stock says «1.000» (a CSV, or a text cell of an Excel) used to bring
// one unit: now its cell stays «1.000» and the row shows among the rows with problems with both readings, 1000 or 1,
// and is not imported, while an Excel's own number 1000 imports a thousand. At a computer's, a tablet's and a phone's
// size; what it creates is deleted however the test ends.
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { SHEET_TYPE, xlsxOf } from './assistant-fixtures';
import { capture } from './captures';
import { cleanInventory, dialog, GENERIC, productBySku, productsReady, stamp } from './inventory-helpers';
import { hostPage, saveSessionForTheSweep, signedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { cleanUp, named, post } from './service-helpers';
import { A } from './stack';
import { untilStill } from './still';

const LIST = 'service-services';
const TWO_WAYS = 'Línea 2: Esta cantidad se puede leer de dos maneras: «1.000» tanto puede ser 1000 como 1. Escribe una de las dos para que no haya duda.';

test.beforeAll(() => {
  cleanUp();
  cleanInventory();
});
test.afterAll(() => {
  cleanUp();
  cleanInventory();
});

async function twoServices(context: BrowserContext): Promise<{ long: string; short: string }> {
  const service = (label: string, minutes: number) =>
    post<{ name: string }>(context, '/service/services', { name: named(label), price: 2000, duration_minutes: minutes, tax_category_key: 'service.generic' });
  const [long, short] = await Promise.all([service('Jornada', 1200), service('Corte', 60)]);
  return { long: long.name, short: short.name };
}

/** Types both ends of the duration filter and applies them; the panel closes. */
async function filterDuration(page: Page, from: string, to: string): Promise<void> {
  const view = shown(page);
  const panel = view.locator(`[data-testid=${LIST}-filters-panel]`);
  if (!(await panel.isVisible())) await view.locator(`[data-testid=${LIST}-filters-toggle]`).click();
  await expect(panel).toBeVisible();
  await untilStill(page);
  await panel.locator(`[data-testid=${LIST}-filter-duration_minutes_from] input`).fill(from);
  await panel.locator(`[data-testid=${LIST}-filter-duration_minutes_to] input`).fill(to);
  await view.locator(`[data-testid=${LIST}-filters-apply]`).click();
  await expect(panel).toBeHidden();
}

async function keepsOnlyTheLong(page: Page, names: { long: string; short: string }): Promise<void> {
  const rows = shown(page).locator(`[data-testid=${LIST}-row]`);
  await expect(rows.filter({ hasText: names.long })).toHaveCount(1);
  await expect(rows.filter({ hasText: names.short })).toHaveCount(0);
  await expect(shown(page).locator(`[data-testid=${LIST}-filters-toggle]`)).not.toHaveAttribute('data-invalid', 'true');
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;

  test(`Services: the duration filter «1.000»–«2.000» in Spanish and «1,000»–«2,000» in English keeps 1200 minutes, at ${label}`, async ({ browser }) => {
    const spanish = await signedInSpanish(browser, size, '/service/services');
    try {
      await saveSessionForTheSweep(spanish.context);
      const names = await twoServices(spanish.context);
      await spanish.page.reload();
      await filterDuration(spanish.page, '1.000', '2.000');
      await keepsOnlyTheLong(spanish.page, names);
      await capture(spanish.page, `services-duration-thousands-es-${label}`);
      const english = await hostPage(browser, A, { next: '/service/services', viewport: size });
      try {
        await expect(english.page.locator('html')).toHaveAttribute('lang', /^en/);
        await filterDuration(english.page, '1,000', '2,000');
        await keepsOnlyTheLong(english.page, names);
        await capture(english.page, `services-duration-thousands-en-${label}`);
      } finally {
        await english.context.close();
      }
    } finally {
      await spanish.context.close();
    }
  });
}

test('INVENTORY-F09: a Stock of «1.000» says both readings and is not imported, in a CSV and in an Excel, at the three sizes', async ({ browser }) => {
  const run = stamp();
  const { context, page } = await signedInSpanish(browser, FLEET_SIZES[0], '/inventory/products');
  try {
    await saveSessionForTheSweep(context);
    await productsReady(page);
    const csv = join(tmpdir(), `inventory-thousands-${run}.csv`);
    writeFileSync(csv, ['Nombre;Código;Stock;IVA', `E2E Harina;E2E-THS-1-${run};1.000;${GENERIC}`, `E2E Sal;E2E-THS-2-${run};1000;${GENERIC}`].join('\n'));
    await page.locator('[data-testid="inventory-products-import-file"]').setInputFiles(csv);
    const preview = dialog(page, 'inventory-import-preview');
    await expect(preview.locator('[data-testid=inventory-import-summary]')).toContainText('1 fila lista · 1 con problemas');
    await expect(preview.locator('[data-testid=inventory-import-reason]')).toHaveText([TWO_WAYS]);
    // The cell as the file writes it, the figure its reason quotes; never «1,000», which in Spanish is one.
    const cells = preview.locator('[data-testid=inventory-import-preview-table] tbody tr').first().locator('td');
    await expect(cells).toHaveText(['E2E Harina', `E2E-THS-1-${run}`, '1.000', GENERIC]);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await preview.locator('[data-testid=inventory-import-reason]').scrollIntoViewIfNeeded();
      await expect(preview.locator('[data-testid=inventory-import-reason]')).toBeInViewport();
      await capture(page, `INVENTORY-F09-stock-thousands-${size.width}x${size.height}`);
    }
    await page.setViewportSize(FLEET_SIZES[0]);
    await preview.locator('[data-testid=inventory-import-preview-submit]').click();
    await expect(dialog(page, 'inventory-import-report').locator('[data-testid=inventory-import-report-count-created]')).toContainText('1');
    expect(Number((await productBySku(context, `E2E-THS-2-${run}`)).stock)).toBe(1000);
    await dialog(page, 'inventory-import-report').locator('[data-testid=inventory-import-report-close-button]').click();

    const rows = [
      ['Nombre', 'Código', 'Stock', 'IVA'],
      ['E2E Arroz', `E2E-THS-3-${run}`, '1.000', GENERIC],
      ['E2E Azúcar', `E2E-THS-4-${run}`, 1000, GENERIC],
    ];
    const buffer = Buffer.from(xlsxOf('Productos', rows));
    await page.locator('[data-testid="inventory-products-import-file"]').setInputFiles({ name: 'productos.xlsx', mimeType: SHEET_TYPE, buffer });
    await expect(preview.locator('[data-testid=inventory-import-summary]')).toContainText('1 fila lista · 1 con problemas');
    await expect(preview.locator('[data-testid=inventory-import-reason]')).toHaveText([TWO_WAYS]);
    await preview.locator('[data-testid=inventory-import-preview-submit]').click();
    await expect(dialog(page, 'inventory-import-report')).toBeVisible();
    expect(Number((await productBySku(context, `E2E-THS-4-${run}`)).stock)).toBe(1000);
  } finally {
    await context.close();
  }
});
