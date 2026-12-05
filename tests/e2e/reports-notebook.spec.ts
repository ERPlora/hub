// flow: REPORTS-F02 REPORTS-F04 REPORTS-F06 REPORTS-F07 REPORTS-F08 REPORTS-F09 REPORTS-F10 REPORTS-F11 REPORTS-F12
import { readFileSync } from 'node:fs';

import { expect, type Browser, type Page, test } from '@playwright/test';

import { asks, call, playedTurn, says } from './played-turn';
import { A, api, testid } from './helpers';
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
  await page.getByRole('radio', { name: /^the sales$/i }).click();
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

// The 9.5rem a StatCard keeps on its own; a figure card in a block hugs its content instead.
const STAT_CARD_MIN_HEIGHT = 152;

// The page's bottom padding and the composer's own: anything more is blank space under it.
const COMPOSER_FOOT = 48;

const REPORT_FILES = {
  pdf: 'sales-review.pdf',
  excel: 'sales-review.xlsx',
  notebook: 'sales-review.ipynb',
} as const;
type ReportExport = keyof typeof REPORT_FILES;

// No wait for the menu to finish closing: opening it again at once, as a quick hand does, must work.
async function openBlockItem(page: Page, action: string): Promise<void> {
  await testid(page, 'block-e2e-block-menu').click();
  await page.locator(`ion-popover:not(.overlay-hidden) [data-testid="block-e2e-block-${action}"]`).click();
}

async function chooseChart(page: Page): Promise<void> {
  const button = page.locator('ion-segment:visible [data-testid="block-e2e-block-chart-bar"]');
  if (await button.isVisible()) await button.click();
  else await openBlockItem(page, 'chart-bar');
}

async function exportReport(page: Page, kind: ReportExport): Promise<void> {
  await pressBarAction(page, 'notebook-menu');
  const waiting = page.waitForEvent('download');
  await page.locator(`ion-popover:not(.overlay-hidden) [data-testid="notebook-export-${kind}"]`).click();
  const download = await waiting;
  expect(download.suggestedFilename()).toBe(REPORT_FILES[kind]);
  expect(readFileSync((await download.path()) as string, 'utf8')).toBe(kind);
}

async function verifyExports(page: Page): Promise<void> {
  let csvReady = false;
  await page.route(/\/api\/reports\/blocks\/csv(?:\?.*)?$/, async (route) => {
    const body = csvReady
      ? { filename: 'sales.csv', content_type: 'text/csv', content_base64: Buffer.from('Day,Sales\nMon,400\n').toString('base64') }
      : { error: { code: 'not_found', message: 'No table to export' } };
    await route.fulfill({ status: csvReady ? 200 : 404, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await openBlockItem(page, 'csv');
  await expect(testid(page, 'block-e2e-block-export-error')).toContainText('The CSV could not be downloaded');
  csvReady = true;
  const waiting = page.waitForEvent('download');
  await openBlockItem(page, 'csv');
  const csv = await waiting;
  expect(csv.suggestedFilename()).toBe('sales.csv');
  expect(readFileSync((await csv.path()) as string, 'utf8')).toBe('Day,Sales\nMon,400\n');
  for (const kind of Object.keys(REPORT_FILES) as ReportExport[]) {
    await page.route(new RegExp(`/api/reports/reports/${kind}(?:\\?.*)?$`), async (route) => {
      const file = { filename: REPORT_FILES[kind], content_type: 'application/octet-stream', content_base64: Buffer.from(kind).toString('base64') };
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(file) });
    });
    await exportReport(page, kind);
  }
}

async function mainFlow(browser: Browser, size: (typeof SIZES)[number]): Promise<void> {
  const { context, page } = await localOwner(browser, size);
  try {
    const existing = await api<{ rows: { id: string }[] }>(context, A, 'GET', '/reports/reports?limit=50');
    for (const row of existing.data.rows) await api(context, A, 'POST', '/reports/reports/delete', { id: row.id });
    await expect(testid(page, 'reports-empty')).toBeVisible();
    await expect(testid(page, 'reports-new')).toHaveCount(0);
    await captureReports(page, `reports-list-${size.width}`, 'light');
    await captureReports(page, `reports-list-${size.width}`, 'dark');
    const reportId = await newNotebook(page);
    await expect(testid(page, 'notebook-suggestion-0')).toBeVisible();
    const composer = await testid(page, 'notebook-question').boundingBox();
    expect(size.height - (composer!.y + composer!.height), 'the composer sits at the foot').toBeLessThan(COMPOSER_FOOT);
    await captureReports(page, `reports-notebook-empty-${size.width}`, 'light');
    await captureReports(page, `reports-notebook-empty-${size.width}`, 'dark');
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
    const segment = page.locator('ion-segment [data-testid="block-e2e-block-chart-bar"]');
    if (size.width === 390) await expect(segment).toBeHidden();
    else await expect(segment).toBeVisible();
    await page.route('**/api/reports/blocks/chart', async (route) => {
      const answer = answerBlock(reportId);
      answer.chart = 'bar';
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answer) });
    });
    await chooseChart(page);
    await expect(page.locator('.ep-chart[data-kind="bar"]')).toBeVisible();
    const repeatBox = await testid(page, 'block-e2e-block-recalculate').boundingBox();
    const menuBox = await testid(page, 'block-e2e-block-menu').boundingBox();
    expect(repeatBox!.y).toBeCloseTo(menuBox!.y, 0);
    const blockBox = await page.locator('[data-block-id="e2e-block"]').boundingBox();
    const composerBox = await testid(page, 'notebook-question').boundingBox();
    expect(composerBox!.y).toBeGreaterThan(blockBox!.y);
    await captureReports(page, `reports-notebook-${size.width}`, 'light');
    await captureReports(page, `reports-notebook-${size.width}`, 'dark');
    await saveNotebook(page, reportId);
    await expect(page.locator('.ep-stat-card').first()).toContainText('€1,200.50');
    expect((await page.locator('.ep-stat-card').first().boundingBox())!.height).toBeLessThan(STAT_CARD_MIN_HEIGHT);
    await verifyExports(page);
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
