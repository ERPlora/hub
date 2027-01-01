// flow: REPORTS-F02 REPORTS-F14
import { expect, type Browser, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { testid } from './page-on-view';
import { asks, call, playedTurn, says } from './played-turn';
import { askNotebook, SALES_SOURCE } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots } from './reports-shots';
import { A } from './stack';

const SIZES = [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 375, height: 667 },
] as const;
const NOW = '2027-01-01T10:00:00Z';
const LAST_MONTH = { period: 'last_month', period_from: null, period_to: null };
/** What each block says it counted, by the report's period when it was calculated. */
const SAID: Record<string, Record<string, string>> = {
  expenses: { this_month: 'El 1 de enero de 2027 se gastaron 0,00 €.', last_month: 'En diciembre de 2026 se gastaron 52,00 €.' },
  sales: { last_month: 'En diciembre de 2026 se vendieron 335,00 €.' },
};

function block(reportId: string, id: string, position: number, period: string): Record<string, unknown> {
  return {
    id,
    report_id: reportId,
    position,
    request: id === 'sales' ? 'Ventas' : 'Gastos',
    sources: [SALES_SOURCE],
    chart: '',
    pinned: false,
    result: {
      status: 'done',
      outputs: [{ type: 'text', text: SAID[id][period] }],
      error: null,
      duration_ms: 10,
      corrected: false,
      calculated_at: NOW,
    },
  };
}

function json(body: unknown) {
  return { status: 200, contentType: 'application/json', body: JSON.stringify(body) };
}

/** The Hub of a report on «This month» with a block of expenses: asking for last month's sales makes the report count
 * last month, and each calculation reads the period the report has as it starts. */
async function serveReport(page: Page, id: string): Promise<{ recalculated: string[] }> {
  let period = 'this_month';
  const recalculated: string[] = [];
  const report = () => ({
    id,
    title: 'Cierre',
    saved: true,
    sources: [],
    period,
    period_from: null,
    period_to: null,
    updated_at: NOW,
    blocks: [block(id, 'expenses', 1, 'this_month')],
  });
  await page.route(/\/api\/reports\/reports\/detail(?:\?.*)?$/, (route) => route.fulfill(json(report())));
  await page.route(/\/api\/reports\/blocks\/recalculate$/, async (route) => {
    recalculated.push(period);
    await route.fulfill(json(block(id, 'expenses', 1, period)));
  });
  await page.route(/\/api\/reports\/blocks\/run$/, async (route) => {
    period = 'last_month';
    await route.fulfill(json({ ...block(id, 'sales', 2, period), told: '{"ok":true}', report_period: LAST_MONTH }));
  });
  return { recalculated };
}

async function namedPeriod(browser: Browser, size: (typeof SIZES)[number]): Promise<void> {
  test.setTimeout(120_000);
  const { context, page } = await localOwner(browser, size, { language: 'es' });
  try {
    const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', {});
    expect(created.status).toBe(201);
    const hub = await serveReport(page, created.data.id);
    const tools = page.waitForResponse((response) => new URL(response.url()).pathname === '/api/reports/tools');
    await page.goto(`${A}/reports/reports/${created.data.id}`);
    await tools;
    await expect(testid(page, 'notebook-period')).toContainText('Este mes');
    const turn = playedTurn(page);
    const asked = { request: 'Ventas', sources: [{ key: 'sales', params: {} }], period: { period: 'last_month' } };
    turn.script.push(asks(call('run-1', 'run_block', asked)), says('En diciembre vendiste 335,00 €.'));

    await askNotebook(page, '¿Cuánto vendimos el mes pasado?');
    await expect(page.locator('[data-block-id="sales"]')).toContainText(SAID.sales.last_month);
    await expect(testid(page, 'notebook-period')).toContainText('Mes pasado');
    // The toasts float over every page, out of the page on view.
    const notice = 'El periodo del informe es ahora «Mes pasado»: sus demás bloques se calculan de nuevo.';
    await expect(page.locator('[data-testid="toast-stack"]').getByText(notice)).toBeVisible();
    // The block asked before counts the new period too; the one just asked is not calculated again.
    await expect.poll(() => hub.recalculated).toEqual(['this_month', 'last_month']);
    await expect(page.locator('[data-block-id="expenses"]')).toContainText(SAID.expenses.last_month);
    await captureReports(page, `reports-period-named-${size.width}x${size.height}`, 'light');
    await captureReports(page, `reports-period-named-${size.width}x${size.height}`, 'dark');
  } finally {
    await context.close();
  }
}

test.describe('Reports › a question that names a period', () => {
  test.beforeAll(prepareReportShots);
  for (const size of SIZES) {
    test(`REPORTS-F02 — the period it names becomes the report's for every block at ${size.width}`, async ({ browser }) => {
      await namedPeriod(browser, size);
    });
  }
});
