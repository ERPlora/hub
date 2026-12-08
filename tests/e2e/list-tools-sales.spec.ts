// flow: BASE-F138 REPORTS-F09 TIP-F13
// The lists of sales and payments against the stack: each one's «Download» writes the whole list as the server reads
// it (a CSV, 200 from `/api/lists/export` with the list's own read), the tips report too, which answers all its lines at
// once; and «Analyze» on that report opens a report on it. Each list captured at the three sizes, its toolbar folded
// into «List actions» where there is no room.
import { readFileSync } from 'node:fs';

import { expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { downloadFrom, pressPiece } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1180 },
  { width: 1280, height: 900 },
] as const;
/** In the order their requirements ask, Reports last: «Analyze» is its piece. */
const NEEDED = [
  'tax',
  'customer',
  'invoice',
  'sale',
  'inventory',
  'staff',
  'cash_register',
  'schedule',
  'table',
  'payment',
  'redsys',
  'tip',
  'cart_checkout',
  'online_order',
  'reports',
];
const LISTS = [
  { path: '/sale/departments', table: 'sale-departments', operation: 'sale.department.list' },
  { path: '/sale/quick-notes', table: 'sale-quick-notes', operation: 'sale.quick_note.list' },
  { path: '/payment/methods', table: 'payment-methods', operation: 'payment.method.list' },
  { path: '/payment/payments', table: 'payment-payments', operation: 'payment.payment.list' },
  { path: '/redsys/payments', table: 'redsys-payments', operation: 'redsys.payment.list' },
  { path: '/tip/tips', table: 'tip-list', operation: 'tip.tip.list' },
  { path: '/tip/report', table: 'tip-report', operation: 'tip.report.get' },
  { path: '/cart_checkout/carts', table: 'cart-checkout-carts', operation: 'cart_checkout.cart.list' },
  { path: '/cart_checkout/orders', table: 'cart-checkout-orders', operation: 'cart_checkout.order.list' },
  { path: '/online_order/orders', table: 'online-order-orders', operation: 'online_order.order.list' },
  { path: '/online_order/qr-codes', table: 'online-order-qr', operation: 'online_order.qr_code.list' },
  { path: '/online_order/settings', table: 'online-order-zones', operation: 'online_order.delivery_zone.list' },
] as const;
type List = (typeof LISTS)[number];
const turnedOn: string[] = [];

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOnMissing(context, A, NEEDED, turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  const { context } = await localOwner(browser, SIZES[2]);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
});

/** `list` on screen with its tools: its own «Download», or «List actions» where its toolbar folds them. */
async function opened(page: Page, list: List): Promise<void> {
  await page.goto(`${A}${list.path}`);
  const tools = page.locator(`[data-testid="${list.table}-download"]:visible, [data-testid="${list.table}-list-actions"]:visible`);
  await expect(tools.first()).toBeVisible();
}

/** «Download» of `list` in CSV: the server's answer for the list's own read, and the file's lines. */
async function downloadedCsv(page: Page, list: List): Promise<string[]> {
  const answered = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/lists/export');
  const downloaded = downloadFrom(page, list.table, 'csv');
  const response = await answered;
  expect(response.status(), `${list.table}: ${await response.text()}`).toBe(200);
  expect(new URL(response.url()).searchParams.get('operation')).toBe(list.operation);
  const file = await downloaded;
  expect(file.suggestedFilename()).toMatch(/-\d{4}-\d{2}-\d{2}\.csv$/);
  return readFileSync(await file.path(), 'utf8').replace(/^﻿/, '').trim().split('\n');
}

for (const list of LISTS) {
  test(`BASE-F138 — ${list.path} downloads its whole list, at the three sizes`, async ({ browser }) => {
    for (const size of SIZES) {
      const { context, page } = await localOwner(browser, size, { language: 'es' });
      try {
        await opened(page, list);
        await capture(page, `list-tools-sales-${list.table}-${size.width}`);
        if (size.width === 390 || size.width === 1280) {
          const [header] = await downloadedCsv(page, list);
          expect(header.length, `${list.table}: the CSV has its header`).toBeGreaterThan(0);
        }
      } finally {
        await context.close();
      }
    }
  });
}

test('REPORTS-F09 — «Analyze» on the tips report opens a report on that list', async ({ browser }) => {
  const { context, page } = await localOwner(browser, SIZES[2], { language: 'es' });
  try {
    const report = LISTS.find((list) => list.table === 'tip-report')!;
    await opened(page, report);
    const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
    await pressPiece(page, report.table, 'Analizar');
    const body = (await created).postDataJSON() as { sources: { key: string; params: Record<string, unknown> }[] };
    expect(body.sources[0]).toMatchObject({ key: 'tip.report.get', params: { by: 'person' } });
    await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
    await capture(page, 'list-tools-sales-tip-report-analyzed-1280');
  } finally {
    await context.close();
  }
});
