// flow: BASE-F35, BASE-F31, BASE-F32 — a backup of business `a` with a menu at 12.00, a service without a category
// and a voucher of one of two services named alike («E2E Since Cut …» for women and for men). After the file is
// downloaded from Settings › Data › Export, the menu goes to 14.00, the service into a category and the voucher is
// deleted: loading the file from Import leaves one menu and one service as they are now, with no new row, and brings
// the voucher back on the women's cut. At each of the three sizes, with its own data named `E2E Since …`; `afterAll`
// deletes exactly them, and turns off what the run turned on.
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { importBack, letGo, ownerWith, rowsIn, snap, type SpecOwner } from './backup-file';
import { api } from './hub-api';
import { hostPage } from './login';
import { shown, testid } from './page-on-view';
import { ARTIFACTS } from './paths';
import { psql } from './psql';
import { THREE_SIZES } from './screen';
import { A } from './stack';

const STAMP = Date.now().toString(36).toUpperCase();
const SERVICES = "select id from service_service where name like 'E2E Since %'";
const VOUCHERS = "select id from service_package where name like 'E2E Since %'";

interface Named {
  id: string;
  name: string;
}

let owner: SpecOwner | undefined;

function cleanUp(): void {
  psql(
    [
      `delete from service_packageitem where package_id in (${VOUCHERS})`,
      "delete from service_package where name like 'E2E Since %'",
      `delete from service_assignment where service_id in (${SERVICES})`,
      "delete from service_service where name like 'E2E Since %'",
      "delete from service_category where name like 'E2E Since %'",
      "delete from combo_combo where name like 'E2E Since %'",
    ].join('; '),
  );
}

async function made<T>(context: BrowserContext, path: string, body: unknown, status = 201): Promise<T> {
  const answer = await api<T>(context, A, 'POST', path, body);
  expect(answer.status, `${path}: ${JSON.stringify(answer.data)}`).toBe(status);
  return answer.data;
}

async function rows<T extends Named>(context: BrowserContext, path: string, name: string): Promise<T[]> {
  const page = await api<{ rows: T[] }>(context, A, 'GET', `${path}?search=${encodeURIComponent(name)}&limit=100`);
  expect(page.status).toBe(200);
  return page.data.rows.filter((row) => row.name === name);
}

/** What the report says of one part of an app: «0 new rows · 3 were already there». */
const partLine = (page: Page, app: string, label: string) =>
  shown(page).locator(`[data-testid="report-app"][data-id="${app}"] .report-dataset`).filter({ hasText: new RegExp(`^\\s*${label} ·`) });

test.beforeAll(async ({ browser }) => {
  cleanUp();
  owner = await ownerWith(browser, ['service', 'combo']);
});

test.afterAll(() => letGo(owner, cleanUp));

for (const viewport of THREE_SIZES) {
  test(`what changed since the backup stays one and a voucher of one of two services named alike comes back on it at ${viewport.width}`, async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const tag = `${STAMP}-${viewport.width}`;
    const [menu, review, cut, voucher] = ['Menu', 'Review', 'Cut', 'Voucher'].map((what) => `E2E Since ${what} ${tag}`);
    const [women, men] = [`E2E Since Women ${tag}`, `E2E Since Men ${tag}`];
    const { context, page } = await hostPage(browser, A, { viewport, next: '/settings#data' });

    await made(context, '/combo/combos', { name: menu, price: 1200, tax_category_key: 'restaurant.food' });
    await made(context, '/service/services', { name: review, price: 6000, duration_minutes: 60, tax_category_key: 'service.generic' });
    const cuts: Record<string, string> = {};
    for (const category of [women, men]) {
      await made(context, '/service/categories', { name: category });
      cuts[category] = (await made<Named>(context, '/service/services', { name: cut, category, price: 3000, tax_category_key: 'service.generic' })).id;
    }
    const bono = await made<Named>(context, '/service/packages', { name: voucher, items: [{ service_id: cuts[women], sessions: 5 }] });

    await page.goto(`${A}/settings?data=export#data`);
    for (const app of ['service', 'combo']) await testid(page, `export-data-${app}`).click();
    const [download] = await Promise.all([page.waitForEvent('download'), testid(page, 'export-submit').click()]);
    const saved = join(ARTIFACTS, `backup-changed-since-${tag}-${download.suggestedFilename()}`);
    await download.saveAs(saved);
    expect(rowsIn(saved, 'service.package').find((row) => row.name === voucher)?.items).toEqual([
      { service: cut, service_category: women, sessions: 5 },
    ]);

    await made(context, '/combo/combos/update', { combo: menu, price: 1400 }, 200);
    await made(context, '/service/services/update', { service: review, category: men }, 200);
    await made(context, '/service/packages/delete', { id: bono.id }, 200);

    await page.goto(`${A}/settings#data`);
    await importBack(page, saved);
    await expect(testid(page, 'report-status')).toContainText('Everything went in.');
    await expect(partLine(page, 'combo', 'Menus')).toContainText('0 new rows');
    await expect(partLine(page, 'service', 'Services')).toContainText('0 new rows');
    await expect(partLine(page, 'service', 'Vouchers')).toContainText('1 new row');
    await partLine(page, 'service', 'Vouchers').scrollIntoViewIfNeeded();
    await snap(page, `hub-4711-backup-changed-since-${viewport.width}x${viewport.height}`);

    expect((await rows<Named & { price: number }>(context, '/combo/combos', menu)).map((row) => row.price)).toEqual([1400]);
    const services = await rows<Named & { category_name: string | null }>(context, '/service/services', review);
    expect(services.map((row) => row.category_name)).toEqual([men]);
    const [back] = await rows<Named & { items: { service_id: string; sessions: number }[] }>(context, '/service/packages', voucher);
    expect(back.items.map(({ service_id, sessions }) => [service_id, sessions])).toEqual([[cuts[women], 5]]);
    await context.close();
  });
}
