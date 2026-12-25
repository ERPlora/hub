// flow: BASE-F35, BASE-F31, BASE-F32 — a backup of business `a` with two services named alike, «E2E Cut …» for women
// and for men, each in its category with its own price and minutes. The file downloaded from Settings › Data › Export
// carries both; with both archived, loading the file from Import brings both back as they were and the report says
// «Everything went in.» with 2 new rows; loading it once more duplicates neither. Its data are named `E2E Cut …` /
// `E2E Women …` / `E2E Men …`, and `afterAll` deletes exactly them, and turns Services off again if the run turned it on.
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { importBack, letGo, ownerWith, rowsIn, snap, type SpecOwner } from './backup-file';
import { api } from './hub-api';
import { hostPage } from './login';
import { shown, testid } from './page-on-view';
import { ARTIFACTS } from './paths';
import { psql } from './psql';
import { A } from './stack';

const STAMP = Date.now().toString(36).toUpperCase();
const CUT = `E2E Cut ${STAMP}`;
const CUTS = [
  { category: `E2E Women ${STAMP}`, price: 4500, duration_minutes: 45 },
  { category: `E2E Men ${STAMP}`, price: 2000, duration_minutes: 30 },
];
const DESK = { width: 1440, height: 900 };

interface Service {
  id: string;
  name: string;
  category_name: string | null;
  price: number;
  duration_minutes: number;
}

let owner: SpecOwner | undefined;

function cleanUp(): void {
  psql(
    [
      "delete from service_assignment where service_id in (select id from service_service where name like 'E2E Cut %')",
      "delete from service_service where name like 'E2E Cut %'",
      "delete from service_category where name like 'E2E Women %' or name like 'E2E Men %'",
    ].join('; '),
  );
}

/** The services named like the spec's, on offer, as the business reads them. */
async function cuts(context: BrowserContext): Promise<Array<[string | null, number, number]>> {
  const page = await api<{ rows: Service[] }>(context, A, 'GET', `/service/services?search=${encodeURIComponent(CUT)}&limit=100`);
  expect(page.status).toBe(200);
  return page.data.rows
    .filter((row) => row.name === CUT)
    .map((row): [string | null, number, number] => [row.category_name, row.price, row.duration_minutes])
    .sort();
}

/** What the report says of Services' services: «2 new rows · 5 were already there». */
const servicesLine = (page: Page) =>
  shown(page).locator('[data-testid="report-app"][data-id="service"] .report-dataset').filter({ hasText: /^\s*Services ·/ });

test.beforeAll(async ({ browser }) => {
  cleanUp();
  owner = await ownerWith(browser, ['service']);
});

test.afterAll(() => letGo(owner, cleanUp));

test('two services named alike in two categories both come back from the backup, and loading it again adds neither', async ({ browser }) => {
  test.setTimeout(240_000);
  const { context, page } = await hostPage(browser, A, { viewport: DESK, next: '/settings#data' });
  for (const { category, ...cut } of CUTS) {
    expect((await api(context, A, 'POST', '/service/categories', { name: category })).status).toBe(201);
    const made = await api(context, A, 'POST', '/service/services', { name: CUT, category, tax_category_key: 'service.generic', ...cut });
    expect(made.status, JSON.stringify(made.data)).toBe(201);
  }
  const before = await cuts(context);
  expect(before).toHaveLength(2);

  await page.goto(`${A}/settings?data=export#data`);
  await testid(page, 'export-data-service').click();
  const [download] = await Promise.all([page.waitForEvent('download'), testid(page, 'export-submit').click()]);
  const saved = join(ARTIFACTS, `backup-named-alike-${download.suggestedFilename()}`);
  await download.saveAs(saved);
  expect(rowsIn(saved, 'service.service').filter((row) => row.name === CUT).map((row) => row.category).sort()).toEqual(
    CUTS.map(({ category }) => category).sort(),
  );

  const listed = await api<{ rows: Service[] }>(context, A, 'GET', `/service/services?search=${encodeURIComponent(CUT)}&limit=100`);
  for (const row of listed.data.rows) expect((await api(context, A, 'POST', '/service/services/archive', { id: row.id })).status).toBe(200);
  expect(await cuts(context)).toEqual([]);

  await importBack(page, saved);
  await expect(testid(page, 'report-status')).toContainText('Everything went in.');
  await expect(servicesLine(page)).toContainText('2 new rows');
  await servicesLine(page).scrollIntoViewIfNeeded();
  await snap(page, 'BASE-F32-backup-named-alike-back-1440x900');
  expect(await cuts(context)).toEqual(before);

  await page.goto(`${A}/settings#data`);
  await importBack(page, saved);
  await expect(servicesLine(page)).toContainText('0 new rows');
  expect(await cuts(context)).toEqual(before);
  await context.close();
});
