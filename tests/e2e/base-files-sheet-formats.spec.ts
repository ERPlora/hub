// The preview of Files on a spreadsheet whose cells have their own number formats: a percentage, a time of day and a
// duration show as the sheet shows them, in the person's language, never as the number Excel stores; a time with its
// seconds keeps them, and one without them cuts them, never rounding up the minute.
import { expect, test } from '@playwright/test';

import { SAMPLE, XLSX } from './base-files-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, testid } from './page-on-view';
import { THREE_SIZES } from './screen';
import { A } from './stack';

for (const viewport of THREE_SIZES) {
  test(`BASE-F74 — a sheet shows a percentage, a time and a duration as its cells' formats do at ${viewport.width}`, async ({ browser }) => {
    const name = `horario-${viewport.width}.xlsx`;
    const { context, page } = await signedInSpanish(browser, viewport, '/files');
    try {
      await testid(page, 'files-upload-input').setInputFiles({ name, mimeType: XLSX, buffer: SAMPLE('formats.xlsx') });
      await page.locator(`[data-item="${name}"] [data-testid="files-item-main"]`).click();

      const table = page.locator('[data-testid="file-preview"]').last().locator('[data-testid="file-preview-table"]');
      await expect(table.locator('th')).toHaveText(['Importe', 'Rebaja', 'IVA', 'Entrada', 'Horas', 'Jornada']);
      // 1500 as euros, 0.1 and 0.21 as «0%», 9:30 as «hh:mm», 25:30 as «[h]:mm» and 7.5 as «0.0" h"».
      await expect(table.locator('tbody tr').first().locator('td')).toHaveText(['1500', /^10\s%$/, /^21\s%$/, '9:30', '25:30', '7,5']);
      expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
      await capture(page, `APP-BASE-8-BASE-F74-xlsx-formats-${viewport.width}x${viewport.height}`);
    } finally {
      await api(context, A, 'POST', '/files/delete', { path: name });
      await context.close();
    }
  });
}

for (const viewport of THREE_SIZES) {
  test(`BASE-F74 — a sheet of clock-ins shows its times with their seconds, and cuts them where its format has none, at ${viewport.width}`, async ({
    browser,
  }) => {
    const name = `fichajes-${viewport.width}.xlsx`;
    const { context, page } = await signedInSpanish(browser, viewport, '/files');
    try {
      await testid(page, 'files-upload-input').setInputFiles({ name, mimeType: XLSX, buffer: SAMPLE('times.xlsx') });
      await page.locator(`[data-item="${name}"] [data-testid="files-item-main"]`).click();

      const table = page.locator('[data-testid="file-preview"]').last().locator('[data-testid="file-preview-table"]');
      await expect(table.locator('th')).toHaveText(['Entrada', 'Salida', 'Sin segundos', 'Jornada']);
      // 8:59:45 and 23:59:40 as «h:mm:ss», 8:59:45 as «h:mm» and 8:30:35 as «[h]:mm:ss».
      await expect(table.locator('tbody tr').first().locator('td')).toHaveText(['8:59:45', '23:59:40', '8:59', '8:30:35']);
      expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
      await capture(page, `hub-4523-xlsx-seconds-${viewport.width}x${viewport.height}`);
    } finally {
      await api(context, A, 'POST', '/files/delete', { path: name });
      await context.close();
    }
  });
}
