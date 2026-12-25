// flow: REPORTS-F09 REPORTS-F03 REPORTS-F02
// «Analyze» on Sales opens the notebook on the list's days with its filters as the list shows them (not their keys);
// a change is asked in words for the block, whose code the Hub keeps and never hands to the page; a request answered in
// words alone is said plainly, with the suggested questions and «Retry». The assistant's turn is played by the spec, and the calculation answered by it: the isolated function is
// not part of the stack.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown, testid } from './page-on-view';
import { A } from './stack';
import { asks, call, playedTurn, says } from './played-turn';
import { answerBlock, askNotebook, newNotebook, openBlockItem } from './reports-blocks';
import { pressPiece } from './list-tools-helpers';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';


interface OpenedReport {
  period: string;
  period_from: string | null;
  period_to: string | null;
  sources: { key: string; params: Record<string, unknown>; shown: string[] }[];
}

/** Filters Sales by the business's card method, as the list's funnel does; what the lookup called it. */
async function filterByCard(page: Page): Promise<{ name: string; label: string }> {
  const methods = await api<{ rows: { type: string; name: string }[] }>(page.context(), A, 'GET', '/sale/payment_methods');
  const name = methods.data.rows.find((method) => method.type === 'card')!.name;
  await shown(page).locator('[data-testid=sales-table-filters-toggle]').click();
  const panel = shown(page).locator('[data-testid=sales-table-filters-panel]');
  const payment = panel.locator('[data-testid=sales-table-filter-payment_method_name]');
  await payment.locator('[data-testid=sales-table-filter-payment_method_name-search]').click();
  const option = payment.locator(`[data-testid=sales-table-filter-payment_method_name-option][data-value="${name}"]`);
  const label = (await option.innerText()).trim();
  await option.click();
  await panel.locator('[data-testid=sales-table-filters-apply]').click();
  return { name, label };
}

/** The run of a block answered by the spec, with what the page sent each time. */
async function answeredRuns(page: Page): Promise<Record<string, unknown>[]> {
  const runs: Record<string, unknown>[] = [];
  await page.route('**/api/reports/blocks/run', async (route) => {
    const body = route.request().postDataJSON() as { report_id: string };
    runs.push(body);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answerBlock(body.report_id)) });
  });
  return runs;
}

test.beforeAll(prepareReportShots);

for (const size of REPORT_SIZES) {
  test(`REPORTS-F09 — «Analyze» on Sales by card today opens the notebook on today's date, saying the card as the list does, at ${size.width}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      await page.goto(`${A}/sale/sales`);
      const card = await filterByCard(page);
      const created = page.waitForRequest((request) => request.method() === 'POST' && new URL(request.url()).pathname === '/api/reports/reports');
      await pressPiece(page, 'sales-table', 'Analizar');
      const report = (await (await (await created).response())!.json()) as OpenedReport;
      expect([report.period, report.period_from]).toEqual(['custom', report.period_to]);
      expect(report.sources[0]).toMatchObject({ key: 'sales', params: { payment_method_name: card.name }, shown: [`Pago: ${card.label}`] });
      await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
      await expect(shown(page).locator('.notebook__chips')).toContainText(`Ventas · Pago: ${card.label}`);
      await expect(testid(page, 'notebook-period')).toHaveText(/\d{4}/);
      await captureReports(page, `reports-analyze-${size.width}`, 'light');
    } finally {
      await context.close();
    }
  });
}

for (const size of REPORT_SIZES) {
  test(`REPORTS-F09 — «Analyze» on a month of Expenses opens the notebook on that month, saying its name alone, at ${size.width}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      await page.goto(`${A}/expense/expenses?period=2026-12`);
      await pressPiece(page, 'expense-table', 'Analizar');
      await expect(page).toHaveURL(/\/reports\/reports\/[0-9a-f-]+$/);
      await expect(shown(page).locator('.notebook__chips ion-chip').first()).toHaveText('Gastos');
      await expect(testid(page, 'notebook-period')).toHaveText('1–31 dic 2026');
      await expect(testid(page, 'notebook-suggestion-0')).toHaveText('Resume estos datos');
      await captureReports(page, `reports-analyze-expenses-${size.width}`, 'light');
    } finally {
      await context.close();
    }
  });
}

test('REPORTS-F03 — a change is asked in words for its block, and how it is calculated never reaches the page', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1280, height: 900 });
  try {
    await newNotebook(page);
    const runs = await answeredRuns(page);
    const turn = playedTurn(page);
    const asked = { request: 'Sales this month', sources: [{ key: 'sales', params: {} }] };
    turn.script.push(asks(call('run-1', 'run_block', asked)), says('Added the sales block.'));
    await askNotebook(page, 'Sales this month');
    await expect(page.locator('[data-block-id="e2e-block"]')).toBeVisible();
    const sorted = { ...asked, request: 'Lowest first' };
    turn.script.push(asks(call('run-2', 'run_block', sorted)), says('Sorted from lowest to highest.'));
    await openBlockItem(page, 'edit');
    await testid(page, 'block-e2e-block-change-input').locator('input').fill('Sort it from lowest to highest');
    await testid(page, 'block-e2e-block-change-submit').click();
    await expect.poll(() => turn.bodies.length).toBe(4);
    expect(turn.offered(2)).toEqual(['run_block', 'cannot_answer']);
    expect(runs).toHaveLength(2);
    expect(runs[1]).toEqual({
      ...sorted,
      report_id: runs[0].report_id,
      block_id: 'e2e-block',
      for_call: { continuation: 'next', call_id: 'run-2' },
    });
    expect(JSON.stringify(turn.bodies)).not.toContain('show.');
    await expect(page.locator('pre, code')).toHaveCount(0);
  } finally {
    await context.close();
  }
});

// hub#4087: the field comes out at the foot of the block, under its chart and its table.
for (const size of REPORT_SIZES) {
  test(`REPORTS-F03 — «Ask for a change» brings its field into view with the cursor in it, at ${size.width}`, async ({ browser }) => {
    const { context, page } = await localOwner(browser, size);
    try {
      await newNotebook(page);
      const turn = playedTurn(page);
      await page.route('**/api/reports/blocks/run', async (route) => {
        const answered = answerBlock((route.request().postDataJSON() as { report_id: string }).report_id);
        const table = { type: 'table', columns: ['Hour', 'Sales'], rows: Array.from({ length: 30 }, (_, hour) => [`${hour + 1}`, `${hour * 10}`]) };
        answered.result.outputs.push(table as never);
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answered) });
      });
      turn.script.push(asks(call('run-1', 'run_block', { request: 'Sales by hour', sources: [{ key: 'sales', params: {} }] })), says('Added.'));
      await askNotebook(page, 'Sales by hour');
      const menu = testid(page, 'block-e2e-block-menu');
      await menu.evaluate((element) => element.scrollIntoView({ block: 'start' }));
      await openBlockItem(page, 'edit');
      const field = testid(page, 'block-e2e-block-change-input');
      await expect(field.locator('input')).toBeFocused();
      await expect(field).toBeInViewport({ ratio: 0.95 });
      await captureReports(page, `reports-ask-change-${size.width}`, 'light');
    } finally {
      await context.close();
    }
  });
}

test('REPORTS-F02 — a request answered in words alone is said plainly, with the suggestions and «Retry», which asks it again', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1280, height: 900 });
  try {
    await newNotebook(page);
    await answeredRuns(page);
    const turn = playedTurn(page);
    turn.script.push(says('You sold €471.30 this month.'));
    await askNotebook(page, 'How much did I sell this month?');
    await expect(testid(page, 'notebook-no-block')).toContainText('How much did I sell this month?');
    await expect(testid(page, 'notebook-notice-suggestion-0')).toBeVisible();
    await expect(testid(page, 'notebook-turn-error')).toHaveCount(0);
    await expect(page.locator('[data-block-id]')).toHaveCount(0);
    const asked = { request: 'How much did I sell this month?', sources: [{ key: 'sales', params: {} }] };
    turn.script.push(asks(call('run-1', 'run_block', asked)), says('Added the sales block.'));
    await testid(page, 'notebook-turn-retry').click();
    await expect(page.locator('[data-block-id="e2e-block"]')).toBeVisible();
    await expect(testid(page, 'notebook-no-block')).toHaveCount(0);
    expect(turn.bodies[1].messages.at(-1)).toMatchObject({ role: 'user', content: 'How much did I sell this month?' });
  } finally {
    await context.close();
  }
});
