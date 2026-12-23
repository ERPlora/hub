// SALE-F17 in Chrome, with the real Tables and Sales apps (hub#4091): a table's check parked without touching its title is
// still «Table N» in «Open checks», and once resumed its guest check is headed «Table N» too, never the time it was
// parked at. What a run creates (its zone «E2E PKT <stamp>», its table and check, its product) is deleted after it.
// flow: SALE-F17
import { expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanFloorRun, floorPlanOn, type RunTable, setUpFloorRun } from './floor-run-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { checkAtEachSize, stamp, tillReady } from './sale-helpers';
import { ownerPage } from './service-helpers';
import { A } from './stack';
import { toastSaying } from './toast-helpers';

const RUN = stamp();
const TAG = 'E2E PKT';
const table: RunTable = { id: '', number: `${RUN}P`, check: '' };
const TITLE = `Table ${table.number}`;
let zoneId = '';
const DESK = { width: 1280, height: 800 };
const SIZES = FLEET_SIZES.map((size) => ({ ...size, label: `${size.width}x${size.height}` }));

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanFloorRun(TAG);
  const { context } = await ownerPage(browser, '/table/floor-plan');
  ({ zoneId } = await setUpFloorRun(context, { tag: TAG, stamp: RUN, tables: [table] }));
  await context.close();
});

test.afterAll(() => {
  cleanFloorRun(TAG);
});

/** The window on screen at each size: `title` still reads there. */
async function windowAtEachSize(page: Page, name: string, title: Locator): Promise<void> {
  for (const { label, width, height } of SIZES) {
    await page.setViewportSize({ width, height });
    await expect(title).toBeInViewport();
    await capture(page, `${name}-${label}`);
  }
  await page.setViewportSize(DESK);
}

test('SALE-F17: a table’s check parked as it comes keeps its title in «Open checks» and on its guest check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', DESK);
  try {
    await saveSessionForTheSweep(context);
    await floorPlanOn(page, zoneId);
    await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
    await tillReady(page);
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(TITLE);

    // From «Open checks», as the waiter does; the title comes already written and nobody touches it.
    await shown(page).locator('[data-testid=pos-open-checks]').click();
    await shown(page).locator('[data-testid=pos-checks-park]').click();
    const name = page.locator('input[data-testid=pos-park-name]:visible');
    await expect(name).toHaveValue(TITLE);
    await windowAtEachSize(page, 'sale-park-keeps-title', name);
    await page.locator('[data-testid=pos-park-confirm]:visible').click();
    await expect(toastSaying(page, `Parked as “${TITLE}”`)).toBeVisible();
    const parked = await api<{ label: string }>(context, A, 'GET', `/sale/orders/detail?order_id=${table.check}`);
    expect(parked.data.label).toBe(TITLE);

    const row = shown(page).locator(`[data-testid=pos-parked-${table.check}]`);
    await checkAtEachSize(page, SIZES, async (label) => {
      if (!(await row.isVisible())) await shown(page).locator('[data-testid=pos-open-checks]').click();
      await expect(row.locator('.pos-checks__name')).toHaveText(TITLE);
      await capture(page, `sale-park-open-checks-${label}`);
    });
    await page.setViewportSize(DESK);
    if (!(await row.isVisible())) await shown(page).locator('[data-testid=pos-open-checks]').click();
    await row.click();

    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(TITLE);
    await shown(page).locator('[data-testid=pos-prebill]').click();
    const bill = page.locator('ion-modal[data-testid=pos-prebill]');
    await expect(bill.locator('.pos-bill__label')).toHaveText(TITLE);
    await windowAtEachSize(page, 'sale-park-guest-check', bill.locator('.pos-bill__label'));
  } finally {
    await context.close();
  }
});
