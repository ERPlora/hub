// The preview of Files on a CSV as Excel in Spanish saves it on Windows: separated by semicolons and in Windows-1252.
// Each value in its own column, an amount with a decimal comma in one cell, and its ñ, accents and €.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, testid } from './page-on-view';
import { A } from './stack';

const VIEWPORTS = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;

const CSV = 'proveedor;concepto;importe\nMuñoz e Íñigo;Harina 25 kg;18,50 €\nQA Proveedor;Aceite 5 l;27,90\n';
/** The CSV's bytes in Windows-1252: «€» is 0x80 there, and every other letter of it its Latin-1 byte. */
const WINDOWS_1252 = Buffer.from([...CSV].map((char) => (char === '€' ? 0x80 : char.charCodeAt(0))));

for (const viewport of VIEWPORTS) {
  test(`BASE-F74 — a CSV of Excel on Windows shows its own columns and letters at ${viewport.width}`, async ({ browser }) => {
    const name = `compras-${viewport.width}.csv`;
    const { context, page } = await signedInSpanish(browser, viewport, '/files');
    try {
      await testid(page, 'files-upload-input').setInputFiles({ name, mimeType: 'text/csv', buffer: WINDOWS_1252 });
      await page.locator(`[data-item="${name}"] [data-testid="files-item-main"]`).click();

      const preview = page.locator('[data-testid="file-preview"]').last();
      const table = preview.locator('[data-testid="file-preview-table"]');
      await expect(table.locator('th')).toHaveText(['proveedor', 'concepto', 'importe']);
      await expect(table.locator('tbody tr').first().locator('td')).toHaveText(['Muñoz e Íñigo', 'Harina 25 kg', '18,50 €']);
      await expect(table.locator('tbody tr').last().locator('td')).toHaveText(['QA Proveedor', 'Aceite 5 l', '27,90']);
      expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
      await capture(page, `APP-BASE-8-BASE-F74-csv-semicolons-${viewport.width}x${viewport.height}`);
    } finally {
      await api(context, A, 'POST', '/files/delete', { path: name });
      await context.close();
    }
  });
}
