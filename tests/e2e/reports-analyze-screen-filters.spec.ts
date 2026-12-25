// flow: REPORTS-F09 BASE-F138
// A filter picked outside a list's table (the status of the Agenda, the person of the time clock) is said by its name
// and its value as the screen says them, in the header of the report «Analyze» opens and in the heading of the PDF.
import { expect, type Page, test } from '@playwright/test';

import { removeTagged } from './attendance-helpers';
import { api } from './hub-api';
import { downloadFrom, pressPiece } from './list-tools-helpers';
import { shown } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';
import { A } from './stack';

/** What the heading of the PDF of the list `table` is asked to say of its filters. */
async function saidOnThePdf(page: Page, table: string): Promise<string[]> {
  const asked = page.waitForRequest((request) => new URL(request.url()).pathname.endsWith('/lists/export'));
  await downloadFrom(page, table, 'pdf');
  // Where the tools fold, «Download» and «Analyze» share a menu: the next press waits for this one to close.
  await expect(page.locator('ion-popover:visible')).toHaveCount(0);
  return new URL((await asked).url()).searchParams.getAll('shown').map((text) => text.replace(/\s/g, ' '));
}

/** The first chip of the notebook «Analyze» opens on the list `table`: its data and their filters. */
async function analyzed(page: Page, table: string) {
  await pressPiece(page, table, 'Analizar');
  await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  return shown(page).locator('.notebook__chips ion-chip').first();
}

const TAG = 'E2EScreenFilter';

test.beforeAll(prepareReportShots);
test.beforeAll(() => removeTagged(TAG));
test.afterAll(() => removeTagged(TAG));

for (const size of REPORT_SIZES) {
  test(`REPORTS-F09 BASE-F138 — the Agenda filtered by status says «Estado: Confirmada» in its report and its PDF, at ${size.width}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      await page.goto(`${A}/appointment/agenda?view=list&status=confirmed&date=2026-12-01`);
      expect(await saidOnThePdf(page, 'appointment-list')).toEqual(['Estado: Confirmada', 'Fecha: 1 dic 2026']);
      await expect(await analyzed(page, 'appointment-list')).toHaveText('Agenda · Estado: Confirmada');
      await captureReports(page, `reports-analyze-agenda-${size.width}`, 'light');
    } finally {
      await context.close();
    }
  });

  test(`REPORTS-F09 BASE-F138 — the records of one person say the person by name in their report and their PDF, at ${size.width}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      const { status, data: person } = await api<{ id: string; full_name: string }>(context, A, 'POST', '/staff/members', { first_name: `${TAG} Ana`, last_name: `Ruiz ${Date.now()}` });
      expect(status).toBe(201);
      await page.goto(`${A}/attendance/records?person=${person.id}&month=2026-11`);
      await expect(shown(page).locator('[data-testid=attendance-records-person] input').first()).toHaveValue(person.full_name);
      expect(await saidOnThePdf(page, 'attendance-records')).toEqual([`Persona: ${person.full_name}`, 'Fecha: 1–30 nov 2026']);
      await expect(await analyzed(page, 'attendance-records')).toHaveText(`Registros · Persona: ${person.full_name}`);
      await captureReports(page, `reports-analyze-attendance-${size.width}`, 'light');
    } finally {
      await context.close();
    }
  });
}
