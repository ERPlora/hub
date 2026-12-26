// The preview of Files on a spreadsheet whose cells have their own number formats: a percentage, a time of day and a
// duration show as the sheet shows them, in the person's language, never as the number Excel stores; a time with its
// seconds keeps them, and one without them cuts them, never rounding up the minute; a date with its time keeps its
// seconds too where its format has them.
import { expect, test } from '@playwright/test';

import { SAMPLE, XLSX } from './base-files-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { horizontalOverflow, testid } from './page-on-view';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const SHEETS = [
  {
    title: "BASE-F74 — a sheet shows a percentage, a time and a duration as its cells' formats do",
    file: 'horario',
    sample: 'formats.xlsx',
    headers: ['Importe', 'Rebaja', 'IVA', 'Entrada', 'Horas', 'Jornada'],
    // 1500 as euros, 0.1 and 0.21 as «0%», 9:30 as «hh:mm», 25:30 as «[h]:mm» and 7.5 as «0.0" h"».
    cells: ['1500', /^10\s%$/, /^21\s%$/, '9:30', '25:30', '7,5'],
    shot: 'APP-BASE-8-BASE-F74-xlsx-formats',
  },
  {
    title: 'BASE-F74 — a sheet of clock-ins shows its times with their seconds, and cuts them where its format has none,',
    file: 'fichajes',
    sample: 'times.xlsx',
    headers: ['Entrada', 'Salida', 'Sin segundos', 'Jornada'],
    // 8:59:45 and 23:59:40 as «h:mm:ss», 8:59:45 as «h:mm» and 8:30:35 as «[h]:mm:ss».
    cells: ['8:59:45', '23:59:40', '8:59', '8:30:35'],
    shot: 'hub-4523-xlsx-seconds',
  },
  {
    title: 'BASE-F74 — a sheet shows a date with its time to the second, and cuts the seconds where its format has none,',
    file: 'entradas',
    sample: 'date-times.xlsx',
    headers: ['Entrada', 'Cierre'],
    // 25/12/2026 8:59:45 as «dd/mm/yyyy h:mm:ss» and 25/12/2026 23:59:40 as «dd/mm/yyyy h:mm».
    cells: ['25/12/2026, 8:59:45', '25/12/2026, 23:59'],
    shot: 'hub-4688-xlsx-date-seconds',
  },
];

for (const sheet of SHEETS) {
  for (const viewport of THREE_SIZES) {
    test(`${sheet.title} at ${viewport.width}`, async ({ browser }) => {
      const name = `${sheet.file}-${viewport.width}.xlsx`;
      const { context, page } = await signedInSpanish(browser, viewport, '/files');
      try {
        await saveSessionForTheSweep(context);
        await testid(page, 'files-upload-input').setInputFiles({ name, mimeType: XLSX, buffer: SAMPLE(sheet.sample) });
        await page.locator(`[data-item="${name}"] [data-testid="files-item-main"]`).click();

        const table = page.locator('[data-testid="file-preview"]').last().locator('[data-testid="file-preview-table"]');
        await expect(table.locator('th')).toHaveText(sheet.headers);
        await expect(table.locator('tbody tr').first().locator('td')).toHaveText(sheet.cells);
        expect(await horizontalOverflow(page), 'no sideways scroll').toBeLessThanOrEqual(0);
        await capture(page, `${sheet.shot}-${viewport.width}x${viewport.height}`);
      } finally {
        await api(context, A, 'POST', '/files/delete', { path: name });
        await context.close();
      }
    });
  }
}
