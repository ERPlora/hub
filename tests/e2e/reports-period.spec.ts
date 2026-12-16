// flow: REPORTS-F14
import { expect, type Browser, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { testid } from './page-on-view';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';
import { A } from './stack';

const NOW = '2026-12-16T10:00:00Z';
const SAID: Record<string, string> = { this_month: 'Sales of this month', this_year: 'Sales of this year' };

/** The block as the Hub answers it: calculated with the period the report had when its calculation started. */
function salesBlock(reportId: string, period: string): Record<string, unknown> {
  return {
    id: 'sales',
    report_id: reportId,
    position: 1,
    request: 'Sales',
    sources: [{ key: 'sales', label: 'Sales', params: {}, shown: [] }],
    chart: '',
    pinned: false,
    result: {
      status: 'done',
      outputs: [{ type: 'text', text: SAID[period] }],
      error: null,
      duration_ms: 10,
      corrected: false,
      calculated_at: NOW,
    },
  };
}

function savedReport(id: string, period: string): Record<string, unknown> {
  return {
    id,
    title: 'Sales review',
    saved: true,
    sources: [{ key: 'sales', label: 'Sales', params: {}, shown: [] }],
    period,
    period_from: null,
    period_to: null,
    updated_at: NOW,
    blocks: [salesBlock(id, 'this_month')],
  };
}

function json(body: unknown) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify(body) };
}

/** The Hub of this report: it keeps the period it is given, and each calculation reads it as it starts. The first one,
 * asked as the report opens, waits until `release`. */
async function serveReport(page: Page, id: string) {
  let period = 'this_month';
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const asked: string[] = [];
  await page.route(/\/api\/reports\/reports\/detail(?:\?.*)?$/, (route) => route.fulfill(json(savedReport(id, period))));
  await page.route(/\/api\/reports\/reports\/period$/, async (route) => {
    period = (route.request().postDataJSON() as { period: string }).period;
    await route.fulfill(json(savedReport(id, period)));
  });
  await page.route(/\/api\/reports\/blocks\/recalculate$/, async (route) => {
    const at = period;
    asked.push(at);
    if (asked.length === 1) await held;
    await route.fulfill(json(salesBlock(id, at)));
  });
  return { asked, release };
}

async function chooseThisYear(page: Page): Promise<void> {
  await testid(page, 'notebook-period').click();
  const picker = page.locator('ion-modal[data-testid="period-picker"]');
  await picker.locator('[data-testid="period-select"]').click();
  const options = page.locator('ion-popover.select-popover').last();
  await options.locator('ion-radio').filter({ hasText: /^\s*This year\s*$/ }).click();
  await expect(options).toBeHidden();
  await picker.locator('[data-testid="period-picker-submit"]').click();
  await expect(testid(page, 'notebook-period')).toContainText('This year');
}

async function periodFlow(browser: Browser, size: (typeof REPORT_SIZES)[number]): Promise<void> {
  test.setTimeout(120_000);
  const { context, page } = await localOwner(browser, size);
  try {
    const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
    expect(created.status).toBe(201);
    const hub = await serveReport(page, created.data.id);
    const block = page.locator('[data-block-id="sales"]');
    await page.goto(`${A}/reports/reports/${created.data.id}`);
    await expect(block).toHaveAttribute('aria-busy', 'true');

    await chooseThisYear(page);
    hub.release();
    // The answer of «This month» arrives after the change: it is not painted, and the block is calculated again.
    await expect.poll(() => hub.asked).toEqual(['this_month', 'this_year']);
    await expect(block).not.toHaveAttribute('aria-busy', 'true');
    await expect(block).toContainText(SAID.this_year);
    await expect(block).not.toContainText(SAID.this_month);
    await block.scrollIntoViewIfNeeded();
    await captureReports(page, `reports-period-${size.width}`, 'light');
    await captureReports(page, `reports-period-${size.width}`, 'dark');
  } finally {
    await context.close();
  }
}

test.describe('Reports › a period changed while a block is calculated', () => {
  test.beforeAll(prepareReportShots);
  for (const size of REPORT_SIZES) {
    test(`REPORTS-F14 — the block ends with the figures of the period chosen at ${size.width}`, async ({ browser }) => {
      await periodFlow(browser, size);
    });
  }
});
