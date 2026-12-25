// flow: REPORTS-F02 REPORTS-F08
// On a touch screen, a finger laid on a block's table moves the report up and down, as anywhere else in the notebook: a
// table that fits held the finger and the person took the report for ended there. A table wider than the screen still
// slides sideways under the finger, and that does not move the report. Chrome with touch emulated, the finger through
// DevTools (`Input.dispatchTouchEvent`), on a saved report whose blocks the spec serves.
import { type CDPSession, expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { SALES_SOURCE } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';
import { A } from './stack';

type Size = (typeof REPORT_SIZES)[number];

interface Point {
  x: number;
  y: number;
}

const HOURS = { columns: ['Hour', 'Sales'], rows: [['12:00', 120], ['13:00', 310.5], ['14:00', 280], ['20:00', 405], ['21:00', 390]] };
const WIDE_COLUMNS = ['Number', 'Business day', 'Customer', 'Payment method', 'Salesperson', 'Table', 'Covers', 'Tax', 'Tip', 'Total', 'Notes', 'Channel'];
const WIDE = {
  columns: WIDE_COLUMNS,
  rows: [1, 2, 3].map((n) => [`20261205-000${n}`, '2026-12-05', 'Bar Pepe SL', 'Card', 'Ana', `T${n}`, 4, 21, 5, 121, 'Lunch and drinks', 'Dine in']),
};

function block(reportId: string, id: string, position: number, outputs: unknown[]) {
  return {
    id,
    report_id: reportId,
    position,
    request: `Sales ${id}`,
    sources: [SALES_SOURCE],
    chart: '',
    pinned: false,
    result: { status: 'done', outputs, error: null, duration_ms: 10, corrected: false, calculated_at: '2026-12-25T10:00:00Z' },
  };
}

function blocks(reportId: string) {
  const sentence = { type: 'text', text: 'Sales reached €1,505.50 between December 1 and December 25, 2026.' };
  const chart = { type: 'chart', kind: 'bar', title: 'Sales by day', labels: ['Mon', 'Tue', 'Wed'], values: [400, 500, 300.5], format: 'currency' };
  return [
    block(reportId, 'hours', 1, [sentence, { type: 'table', ...HOURS, formats: { Sales: 'currency' } }]),
    block(reportId, 'wide', 2, [sentence, { type: 'table', ...WIDE, formats: { Tax: 'currency', Tip: 'currency', Total: 'currency' } }]),
    block(reportId, 'days', 3, [sentence, chart]),
    block(reportId, 'more-days', 4, [sentence, chart]),
  ];
}

function json(body: unknown) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify(body) };
}

async function serveReport(page: Page, reportId: string): Promise<void> {
  const served = blocks(reportId);
  const detail = { id: reportId, title: 'Sales review', saved: true, sources: [SALES_SOURCE], period: 'this_month', period_from: null, period_to: null, updated_at: '2026-12-25T10:00:00Z', blocks: served };
  await page.route(/\/api\/reports\/reports\/detail(?:\?.*)?$/, (route) => route.fulfill(json(detail)));
  await page.route(/\/api\/reports\/blocks\/recalculate$/, (route) => {
    const { id } = route.request().postDataJSON() as { id: string };
    return route.fulfill(json(served.find((item) => item.id === id)));
  });
}

async function touch(cdp: CDPSession, type: 'touchStart' | 'touchMove' | 'touchEnd', at?: Point): Promise<void> {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [at] : [] });
}

/** A finger laid on `from`, slid by `by` in ten steps and lifted, as a quick swipe. */
async function swipe(cdp: CDPSession, from: Point, by: Point): Promise<void> {
  await touch(cdp, 'touchStart', from);
  for (let step = 1; step <= 10; step++) await touch(cdp, 'touchMove', { x: from.x + (by.x * step) / 10, y: from.y + (by.y * step) / 10 });
  await touch(cdp, 'touchEnd');
}

/** Where `region` is on the screen and how far it is slid sideways, once nothing moves any more after a swipe. */
async function stillPlace(region: Locator): Promise<{ top: number; left: number }> {
  const place = () => region.evaluate((element) => ({ top: Math.round(element.getBoundingClientRect().top), left: Math.round(element.scrollLeft) }));
  let last = '';
  await expect.poll(async () => {
    const now = JSON.stringify(await place());
    const same = now === last;
    last = now;
    return same;
  }, { intervals: [250], message: 'the report kept gliding after the swipe' }).toBe(true);
  return place();
}

/** The middle of `region`, put on view with room under it for the finger to slide. */
async function onView(page: Page, region: Locator): Promise<Point> {
  await region.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const box = (await region.boundingBox())!;
  return { x: box.x + Math.min(box.width / 2, 120), y: box.y + box.height / 2 };
}

const tableOf = (page: Page, id: string): Locator => page.locator(`[data-block-id="${id}"]`).getByTestId('block-output-table');

async function upAndDownOverATable(page: Page, cdp: CDPSession, id: string): Promise<void> {
  const region = tableOf(page, id);
  const finger = await onView(page, region);
  const before = await stillPlace(region);
  await swipe(cdp, finger, { x: 0, y: -160 });
  const after = await stillPlace(region);
  expect(before.top - after.top, `a finger slid up on the table of «${id}» moves the report up`).toBeGreaterThan(60);
}

async function sidewaysOverAWideTable(page: Page, cdp: CDPSession): Promise<void> {
  const region = tableOf(page, 'wide');
  expect(await region.evaluate((element) => element.scrollWidth > element.clientWidth), 'the table is wider than its block').toBe(true);
  const finger = await onView(page, region);
  const before = await stillPlace(region);
  await swipe(cdp, finger, { x: -160, y: 0 });
  const after = await stillPlace(region);
  expect(after.left, 'a finger slid sideways slides the wide table').toBeGreaterThan(before.left + 40);
  expect(Math.abs(after.top - before.top), 'and leaves the report where it was').toBeLessThanOrEqual(2);
}

async function touchFlow(page: Page, size: Size): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await upAndDownOverATable(page, cdp, 'hours');
  await upAndDownOverATable(page, cdp, 'wide');
  await sidewaysOverAWideTable(page, cdp);
  await captureReports(page, `reports-touch-scroll-${size.width}`, 'light');
}

test.describe('Reports › a finger on a block’s table', () => {
  test.beforeAll(prepareReportShots);
  for (const size of REPORT_SIZES) {
    test(`REPORTS-F08 — moves the report up and down and slides a wide table sideways at ${size.width}`, async ({ browser }) => {
      test.setTimeout(120_000);
      const { context, page } = await localOwner(browser, size, { hasTouch: true });
      const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
      expect(created.status).toBe(201);
      try {
        await serveReport(page, created.data.id);
        await page.goto(`${A}/reports/reports/${created.data.id}`);
        // The app's first paint, served by Vite's dev server, can pass the usual wait on a busy machine.
        await expect(page.locator('[data-block-id="more-days"]')).toBeAttached({ timeout: 30_000 });
        await expect(tableOf(page, 'hours').locator('td').first()).toHaveText('12:00');
        await touchFlow(page, size);
      } finally {
        await api(context, A, 'POST', '/reports/reports/delete', { id: created.data.id });
        await context.close();
      }
    });
  }
});
