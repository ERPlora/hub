// flow: REPORTS-F02 REPORTS-F04 REPORTS-F06 REPORTS-F07 REPORTS-F08 REPORTS-F09
import { expect, type Browser, type Page, test } from '@playwright/test';

import { asks, call, playedTurn, says } from './played-turn';
import { testid } from './helpers';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots } from './reports-shots';
import { pressBarAction } from './topbar';
const SIZES = [
  { width: 390, height: 844 },
  { width: 820, height: 1112 },
  { width: 1280, height: 900 },
] as const;

function answerBlock(reportId: string) {
  return {
    id: 'e2e-block',
    report_id: reportId,
    position: 1,
    request: 'Sales this month',
    code: 'show.chart(sales.groupby("day")["total"].sum(), kind="line")',
    sources: [{ key: 'sales', label: 'Sales', params: {} }],
    chart: '',
    result: {
      status: 'done',
      outputs: [
        { type: 'text', text: 'Sales reached €1,200.50 this month.' },
        { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' },
        { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue', 'Wed'], values: [400, 500, 300.5] },
      ],
      stdout: '',
      error: null,
      duration_ms: 12,
      corrected: false,
      calculated_at: '2026-12-05T10:00:00Z',
    },
    told: '{"ok":true,"block_id":"e2e-block"}',
  };
}

async function newNotebook(page: Page): Promise<string> {
  if (await testid(page, 'reports-empty-new').isVisible()) await testid(page, 'reports-empty-new').click();
  else await pressBarAction(page, 'reports-new');
  await page.locator('[data-testid="report-source-select"]:visible').click();
  await page.getByRole('radio', { name: /sales/i }).click();
  await page.locator('[data-testid="report-source-picker-submit"]:visible').click();
  await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
  return page.url().split('/').at(-1)!;
}

async function saveNotebook(page: Page, reportId: string): Promise<void> {
  await page.route('**/api/reports/reports/save', async (route) => {
    const body = route.request().postDataJSON() as { title: string };
    const saved = answerBlock(reportId);
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: reportId,
        title: body.title,
        saved: true,
        sources: saved.sources,
        period: 'this_month',
        period_from: null,
        period_to: null,
        updated_at: '2026-12-05T10:01:00Z',
        blocks: [saved],
      }),
    });
  });
  await pressBarAction(page, 'notebook-save');
  await page.locator('[data-testid="notebook-save-modal-submit"]:visible').click();
  await expect(page.locator('[data-testid="notebook-save-modal"]')).toBeHidden();
}

async function mainFlow(browser: Browser, size: (typeof SIZES)[number]): Promise<void> {
  const { context, page } = await localOwner(browser, size);
  try {
    await expect(page.locator('[data-testid="reports-empty"], [data-testid="reports-list"]')).toBeVisible();
    await captureReports(page, `reports-list-${size.width}`, 'light');
    await captureReports(page, `reports-list-${size.width}`, 'dark');
    const reportId = await newNotebook(page);
    const turn = playedTurn(page);
    await page.route('**/api/reports/blocks/run', async (route) => {
      const body = route.request().postDataJSON() as { report_id: string };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answerBlock(body.report_id)) });
    });
    turn.script.push(
      asks(call('run-1', 'run_block', {
        request: 'Sales this month',
        sources: [{ key: 'sales', params: {} }],
        code: 'show.text("Sales")',
      })),
      says('Added the sales block.'),
    );
    await testid(page, 'notebook-question').locator('input').fill('Sales this month');
    await testid(page, 'notebook-ask').click();
    await expect(page.locator('[data-block-id="e2e-block"]')).toBeVisible();
    expect(turn.offered(0)).toEqual(expect.arrayContaining(['run_block', 'cannot_answer']));
    expect(turn.bodies[1].messages.at(-1)).toMatchObject({ role: 'tool', tool_call_id: 'run-1', content: '{"ok":true,"block_id":"e2e-block"}' });
    await expect(page.locator('.ep-chart[data-kind="line"]')).toBeVisible();
    await page.route('**/api/reports/blocks/chart', async (route) => {
      const answer = answerBlock(reportId);
      answer.chart = 'bar';
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) });
    });
    await page.locator('[data-testid="block-e2e-block-chart-bar"]').click();
    await expect(page.locator('.ep-chart[data-kind="bar"]')).toBeVisible();
    const blockBox = await page.locator('[data-block-id="e2e-block"]').boundingBox();
    const composerBox = await testid(page, 'notebook-question').boundingBox();
    expect(composerBox!.y).toBeGreaterThan(blockBox!.y);
    await captureReports(page, `reports-notebook-${size.width}`, 'light');
    await captureReports(page, `reports-notebook-${size.width}`, 'dark');
    await saveNotebook(page, reportId);
    await expect(page.locator('.ep-stat-card').first()).toContainText('€1,200.50');
  } finally {
    await context.close();
  }
}

test.beforeAll(prepareReportShots);

for (const size of SIZES) {
  test(`REPORTS-F02 — ask, chart and save a notebook at ${size.width}`, async ({ browser }) => {
    await mainFlow(browser, size);
  });
}
