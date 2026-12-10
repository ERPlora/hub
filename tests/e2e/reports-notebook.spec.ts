// flow: REPORTS-F02 REPORTS-F04 REPORTS-F06 REPORTS-F07 REPORTS-F08 REPORTS-F09 REPORTS-F10 REPORTS-F11
import { readFileSync } from 'node:fs';

import { expect, type Browser, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { testid } from './page-on-view';
import { A } from './stack';
import { asks, call, playedTurn, says } from './played-turn';
import { answerBlock, askNotebook, newNotebook, openBlockItem } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';
import { pressBarAction } from './topbar';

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

const NEW_REPORT_SUGGESTIONS = [
  'How much did I sell this month?',
  'Which products sell the most and which the least?',
  'At what times do I sell most?',
];

const REPORT_FILES = {
  pdf: 'sales-review.pdf',
  excel: 'sales-review.xlsx',
} as const;
type ReportExport = keyof typeof REPORT_FILES;

async function chooseChart(page: Page): Promise<void> {
  const button = page.locator('ion-segment:visible [data-testid="block-e2e-block-chart-bar"]');
  if (await button.isVisible()) await button.click();
  else await openBlockItem(page, 'chart-bar');
}

// On a narrow screen the data button folds into the block's menu, as the chart kinds do.
async function toggleData(page: Page): Promise<void> {
  const button = testid(page, 'block-e2e-block-data');
  if (await button.isVisible()) await button.click();
  else await openBlockItem(page, 'data');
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

async function mainFlow(browser: Browser, size: (typeof REPORT_SIZES)[number]): Promise<void> {
  const { context, page } = await localOwner(browser, size);
  try {
    const existing = await api<{ rows: { id: string }[] }>(context, A, 'GET', '/reports/reports?limit=50');
    for (const row of existing.data.rows) await api(context, A, 'POST', '/reports/reports/delete', { id: row.id });
    await expect(testid(page, 'reports-empty')).toBeVisible();
    await expect(testid(page, 'reports-list-add')).toHaveCount(0);
    await captureReports(page, `reports-list-${size.width}`, 'light');
    await captureReports(page, `reports-list-${size.width}`, 'dark');
    const reportId = await newNotebook(page);
    // Opened without data: only its period heads it, and the suggestions are those of all the data the owner sees.
    await expect(page.locator('.notebook__chips ion-chip')).toHaveText(['This month']);
    await expect(page.locator('[data-testid^="notebook-suggestion-"]')).toHaveText(NEW_REPORT_SUGGESTIONS);
    await expect(page.locator('[data-testid="report-source-picker"]')).toHaveCount(0);
    const composer = await testid(page, 'notebook-question').boundingBox();
    expect(size.height - (composer!.y + composer!.height), 'the composer sits at the foot').toBeLessThan(COMPOSER_FOOT);
    await captureReports(page, `reports-notebook-empty-${size.width}`, 'light');
    await captureReports(page, `reports-notebook-empty-${size.width}`, 'dark');
    const turn = playedTurn(page);
    const asked: { report_id: string; for_call?: unknown }[] = [];
    await page.route('**/api/reports/blocks/run', async (route) => {
      const body = route.request().postDataJSON() as { report_id: string };
      asked.push(body);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answerBlock(body.report_id)) });
    });
    turn.script.push(
      asks(call('run-1', 'run_block', {
        request: 'Sales this month',
        sources: [{ key: 'sales', params: {} }],
      })),
      says('Added the sales block.'),
    );
    await askNotebook(page, 'Sales this month');
    await expect(page.locator('[data-block-id="e2e-block"]')).toBeVisible();
    // The notebook's tools go with every round of its request: the Hub then offers them alone.
    expect([turn.offered(0), turn.offered(1)]).toEqual([['run_block', 'cannot_answer'], ['run_block', 'cannot_answer']]);
    // The block's calculation goes with the chat's call, so it counts in the message the chat already spent.
    expect(asked.map((body) => body.for_call)).toEqual([{ continuation: 'next', call_id: 'run-1' }]);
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
    await toggleData(page);
    await expect(testid(page, 'block-e2e-block-data-panel')).toContainText('€400.00');
    await toggleData(page);
    await expect(testid(page, 'block-e2e-block-data-panel')).toBeHidden();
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

for (const size of REPORT_SIZES) {
  test(`REPORTS-F02 — ask, chart and save a notebook at ${size.width}`, async ({ browser }) => {
    await mainFlow(browser, size);
  });
}
