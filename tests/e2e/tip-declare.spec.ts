// flow: TIP-F07, TIP-F14, TIP-F13 — the employee clocks in and serves a check that leaves her a tip by card, and the owner
// pays her part of it another way. In Tips → My tips she sees what was paid to her and what is still owed to her, and
// before clocking out she declares the cash she received in hand, then declares again to correct it: the last one
// counts. In Tips → Report → «To pay» the owner sees her line with what was paid and what is pending, and exports it.
// Each screen seen at a phone, an Android tablet and a desk. What this file makes is deleted after it, and the drawer
// and the apps it changed go back as they were.
import { readFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { A, api, EMPLOYEE, login, psql, saveSessionForTheSweep, shown, turnOffTurnedOn, turnOnMissing } from './helpers';
import { cleanInventory, createProduct } from './inventory-helpers';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { capturedAtEachSize } from './screen';
import { ownerPage } from './service-helpers';
import { recordOf } from './staff-helpers';
import { pickSelect } from './tax-helpers';
import { lookedAtEachSize } from './tip-helpers';

const RUN = stamp();
const SKU = `E2E-TIPD-${RUN}`;

const turnedOn: string[] = [];
let started: string;
let bea: { id: string; full_name: string };

async function post(context: BrowserContext, path: string, body: Record<string, unknown>): Promise<void> {
  const res = await api(context, A, 'POST', path, body);
  expect(res.status, `${path} ${JSON.stringify(res.data)}`).toBeLessThan(300);
}

/** «Declare shift tips» opened, `amount` written and declared. */
async function declare(page: Page, amount: string, look?: string): Promise<void> {
  await shown(page).locator('[data-testid=tip-mine-declare]').click();
  const field = page.locator('[data-testid=tip-declare-amount]');
  if (look) await lookedAtEachSize(page, look, field);
  await field.locator('input').fill(amount);
  await page.locator('[data-testid=tip-declare-submit]').click();
  await expect(page.locator('[data-testid=tip-declare-amount]')).toBeHidden();
}

function declared(): string {
  return psql(`select string_agg(amount::text, ',') from tip_declaration where member_id = '${bea.id}' and created_at >= '${started}'`);
}

test.beforeAll(async ({ browser }) => {
  started = new Date().toISOString();
  // Her user has to have entered once for a record of Staff to be linked to it.
  const employee = await browser.newContext({ baseURL: A });
  await login(await employee.newPage(), A, '/tip/mine', EMPLOYEE);
  await employee.close();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOnMissing(context, A, ['tip', 'attendance'], turnedOn);
  await drawerOff(context);
  bea = await recordOf(context, EMPLOYEE.email, `E2E Tip Bea ${RUN}`);
  const clockIn = await api(context, A, 'POST', '/attendance/clock_in', { member_id: bea.id });
  expect([200, 201, 409], JSON.stringify(clockIn.data)).toContain(clockIn.status);
  const product = await createProduct(context, { name: `E2E Tip declare ${RUN}`, sku: SKU, price: 2000 });
  const sale = await chargeByApi(context, { lines: [{ product: product.sku, quantity: '1' }], payments: [{ method: 'card' }], staff_id: bea.id });
  await post(context, '/tip/tips', { sale: sale.number, method: 'card', amount: 300 });
  await post(context, '/tip/payouts', { member_id: bea.id, amount: 100, way: 'other' });
  await context.close();
});

test.afterAll(async ({ browser }) => {
  psql(`delete from tip_declaration where member_id = '${bea.id}' and created_at >= '${started}'`);
  psql(`delete from tip_payout where member_id = '${bea.id}' and created_at >= '${started}'`);
  psql(`delete from tip_tip where created_at >= '${started}'`);
  psql(`delete from attendance_break where record_id in (select id from attendance_record where member_id = '${bea.id}' and clock_in_at >= '${started}')`);
  psql(`delete from attendance_record where member_id = '${bea.id}' and clock_in_at >= '${started}'`);
  cleanSales();
  cleanInventory();
  restoreDrawer();
  const { context } = await ownerPage(browser, '/sale/pos');
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

test('TIP-F14, TIP-F07: the employee sees what is paid and owed to her, and declares the cash received in hand', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A, viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  try {
    await login(page, A, '/tip/mine', EMPLOYEE);
    await saveSessionForTheSweep(context);
    const mine = shown(page);
    const own = (await api<{ paid: number; pending: number }>(context, A, 'GET', '/tip/report/mine')).data;
    expect([own.paid, own.pending]).toEqual([100, 200]);
    await expect(mine.locator('[data-testid=tip-mine-paid]')).toContainText(/1[.,]00/);
    await expect(mine.locator('[data-testid=tip-mine-pending]')).toContainText(/2[.,]00/);
    await capturedAtEachSize(page, 'tip-mine-payouts', 'tip-mine-pending');

    await declare(page, '8', 'tip-declare');
    expect(declared()).toBe('800');
    await declare(page, '5,50');
    expect(declared()).toBe('550');
  } finally {
    await context.close();
  }
});

test('TIP-F13: in the report «To pay» the owner sees what was paid to each one and what is pending, and exports it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/tip/report');
  await saveSessionForTheSweep(page.context());
  const report = shown(page);
  await pickSelect(page, report.locator('[data-testid=tip-report-by]'), /^(To pay|Por pagar)$/);
  await expect(report.locator('[data-testid=tip-report-period]')).toHaveCount(0);
  const hers = report.locator('[data-testid=tip-report-row]', { hasText: bea.full_name }).first();
  await expect(hers).toContainText(/1[.,]00/);
  await expect(hers).toContainText(/2[.,]00/);
  await expect(report.locator('[data-testid=tip-report-due-pending]')).toBeVisible();
  await capturedAtEachSize(page, 'tip-report-due', 'tip-report-row');

  const download = page.waitForEvent('download');
  await report.locator('[data-testid=tip-report-export]').click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^tips-due-\d{4}-\d{2}-\d{2}\.csv$/);
  expect(readFileSync(await file.path(), 'utf8')).toContain(`${bea.full_name},1.00,2.00`);
});
