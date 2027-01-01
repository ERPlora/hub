// flow: INVENTORY-F09, INVENTORY-F11 — a CSV with a column per field of the business's own: each goes to its field by
// itself in «Revisa la importación» (seen at three sizes), its values are kept with the product, a cell that is not
// valid says so with the name of its field, and the CSV of the list brings them back.
import { readFile } from 'node:fs/promises';

import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { dropOwnFields, makeField } from './custom-fields-journey';
import { cleanInventory, dialog, productBySku, productsReady, searchProducts, stamp } from './inventory-helpers';
import { downloadFrom } from './list-tools-helpers';
import { whileSignedInSpanish } from './login';
import { THREE_SIZES } from './screen';

const ENTITY = 'inventory.product';
const clean = (): void => {
  cleanInventory();
  dropOwnFields(ENTITY);
};
test.beforeAll(clean);
test.afterAll(clean);

test('INVENTORY-F09, F11: the custom fields come in a CSV and go back out in it', async ({ browser }) => {
  test.setTimeout(240_000);
  await whileSignedInSpanish(browser, THREE_SIZES[2], '/inventory/products', async (page, context) => {
    const run = stamp();
    const weight = await makeField(context, ENTITY, 'E2E Peso', 'number');
    const vegan = await makeField(context, ENTITY, 'E2E Vegano', 'boolean');
    await page.reload();
    await productsReady(page);
    const file = [
      'Nombre;SKU;Precio;IVA;E2E Peso;e2e vegano',
      `E2E Tofu;E2E-T-${run};2,50;product.generic;1,5;Sí`,
      `E2E Queso;E2E-Q-${run};4,00;product.generic;mucho;No`,
    ].join('\n');
    await page.locator('[data-testid="inventory-products-import-file"]').setInputFiles({ name: 'productos.csv', mimeType: 'text/csv', buffer: Buffer.from(file) });

    const preview = dialog(page, 'inventory-import-preview');
    const summary = preview.locator('[data-testid=inventory-import-summary]');
    await expect(summary).toContainText('E2E Peso: Introduce un número.');
    await expect(preview.locator('[data-testid=inventory-import-preview-table] th').nth(5)).toHaveText('E2E Vegano');
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await summary.scrollIntoViewIfNeeded();
      await capture(page, `inventory-import-custom-fields-${size.width}x${size.height}`);
    }
    await preview.locator('[data-testid=inventory-import-preview-submit]').click();
    const report = dialog(page, 'inventory-import-report');
    await expect(report).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(report).toBeHidden();
    const { custom_fields: kept } = (await productBySku(context, `E2E-T-${run}`)) as unknown as { custom_fields: { field_id: string; value: string }[] };
    expect(Object.fromEntries(kept.map((field) => [field.field_id, field.value]))).toMatchObject({ [weight]: '1.5', [vegan]: 'true' });

    await searchProducts(page, `E2E-T-${run}`);
    const downloaded = await downloadFrom(page, 'inventory-products', 'csv');
    const [header, row] = (await readFile(await downloaded.path(), 'utf8')).trim().split('\n');
    expect([header.trim(), row.trim()].map((line) => line.split(';').slice(-2))).toEqual([['E2E Peso', 'E2E Vegano'], ['1,5', 'Sí']]);
  });
});
