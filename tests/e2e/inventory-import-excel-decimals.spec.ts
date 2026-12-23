// flow: INVENTORY-F09 — an Excel whose prices, costs and stock have decimals, imported with the Hub in Spanish: «Revisa
// la importación» writes them as Spanish does («6,5»), where an Excel keeps them with a point, at a phone, a tablet and
// a desk (`INVENTORY-F09-excel-<W>x<H>`); and the products are born with those very figures.
import { expect, test } from '@playwright/test';

import { SHEET_TYPE, xlsxOf } from './assistant-fixtures';
import { capture } from './captures';
import { pointedDecimals } from './decimal-points';
import { cleanInventory, dialog, productBySku, productsReady, stamp } from './inventory-helpers';
import { saveSessionForTheSweep, signedInSpanish } from './login';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
];

test.afterAll(cleanInventory);

test('INVENTORY-F09: the first rows of an Excel say their prices with a comma in Spanish, and import them as they are', async ({ browser }) => {
  const run = stamp();
  const { context, page } = await signedInSpanish(browser, SIZES[0], '/inventory/products');
  try {
    await saveSessionForTheSweep(context);
    await productsReady(page);
    const rows = [
      ['Nombre', 'Código', 'Precio', 'Coste', 'Stock', 'IVA'],
      ['E2E Queso curado', `E2E-XLS-1-${run}`, 6.5, 3.2, 12, 'product.generic'],
      ['E2E Aceite de oliva 0.75 l', `E2E-XLS-2-${run}`, 11.25, 7, 4, 'product.generic'],
    ];
    const buffer = Buffer.from(xlsxOf('Productos', rows));
    await page.locator('[data-testid="inventory-products-import-file"]').setInputFiles({ name: 'productos.xlsx', mimeType: SHEET_TYPE, buffer });

    const preview = dialog(page, 'inventory-import-preview');
    await expect(preview.locator('[data-testid=inventory-import-summary]')).toContainText('2 filas listas');
    const cells = preview.locator('[data-testid=inventory-import-preview-table] tbody tr').first().locator('td');
    await expect(cells).toHaveText(['E2E Queso curado', `E2E-XLS-1-${run}`, '6,5', '3,2', '12', 'product.generic']);
    // Only a name keeps the point it was written with: it is what the product will be called.
    expect(await pointedDecimals(page, '[data-testid=inventory-import-preview]')).toEqual(['E2E Aceite de oliva 0.75 l']);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const table = preview.locator('[data-testid=inventory-import-preview-table]');
      await table.scrollIntoViewIfNeeded();
      await expect(table).toBeVisible();
      await capture(page, `INVENTORY-F09-excel-${size.width}x${size.height}`);
    }
    await preview.locator('[data-testid=inventory-import-preview-submit]').click();
    await expect(dialog(page, 'inventory-import-report')).toBeVisible();
    expect(await productBySku(context, `E2E-XLS-1-${run}`)).toMatchObject({ price: 650, cost: 320 });
    expect(await productBySku(context, `E2E-XLS-2-${run}`)).toMatchObject({ price: 1125, cost: 700 });
  } finally {
    await context.close();
  }
});
