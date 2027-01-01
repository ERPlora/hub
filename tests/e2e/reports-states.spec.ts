// flow: REPORTS-F01 REPORTS-F02 REPORTS-F08
import { expect, type Browser, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { testid } from './page-on-view';
import { A } from './stack';
import { asks, call, playedTurn, says } from './played-turn';
import { askNotebook, SALES_SOURCE, THIS_MONTH } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { captureReports, prepareReportShots, REPORT_SIZES } from './reports-shots';

const NOW = '2026-12-05T10:00:00Z';

const MESSAGES: Record<string, string> = {
  runner_unavailable: 'The calculation is unavailable now.',
  timeout: 'The calculation took too long.',
  code_error: 'This block could not be calculated.',
};

function result(status: string, code = ''): Record<string, unknown> {
  return {
    status,
    outputs: [],
    error: code ? { reason: code, message: MESSAGES[code] } : null,
    duration_ms: 10,
    corrected: false,
    calculated_at: NOW,
  };
}

function stateBlock(id: string, position: number, outcome: Record<string, unknown> | null) {
  const names: Record<string, string> = {
    running: 'Sales by hour', corrected: 'Sales this month', empty: 'Sales in January', failed: 'Products sold', timeout: 'Staff summary',
    nothing: 'Sales to compare with the expenses',
  };
  return {
    id,
    report_id: 'report',
    position,
    request: names[id],
    sources: [SALES_SOURCE],
    chart: '',
    result: outcome,
  };
}

function completed(): Record<string, unknown> {
  return {
    ...result('done'),
    corrected: true,
    outputs: [
      { type: 'text', text: 'The calculation corrected itself.' },
      { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' },
      { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue', 'Wed'], values: [400, 500, 300.5], format: 'number' },
      { type: 'image', media_type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAABG0lEQVR4nOWZy23EMBBD6YcUk7PPKWJL2NJSQsrY09S0FWQhjT4WrXc1wCFNyRCs4/XzLWeQOcgcZA4yB5mDzEHmIHOQOcgcZM7XCNHz9/Hfo3j+9Z11dDzMffA9LsnRJUCV9b4xjsYAaeu9YnC5e7XpcLn7RjVWcN+iySLu08qs4z6nz1LuE1PsjxKs9vprZ23TwDnx9VdN3KYB7wDn9PVTPnePBlYGmYPMQeYgc5A5aIcA0ftvVCFRMHePBu4QIKavoiibuE0DmltCFM/aqQHNKiFqplQ3MDpDVOpnltC4DFGvnNwDIzJESjO/iftmiKxa01eoV4Zo0Nn+juwmt5Q3uSe+BGQOMgeZg8xB5iBzkDnIHGQOVxto5Q3w1FTbH5ebCwAAAABJRU5ErkJggg==' },
      { type: 'file', name: 'sales.txt', media_type: 'text/plain', data: 'U2FsZXM=' },
    ],
  };
}

function detail(id: string): Record<string, unknown> {
  return {
    id,
    title: 'States of the notebook',
    saved: true,
    sources: [SALES_SOURCE],
    period: 'this_month',
    period_from: null,
    period_to: null,
    updated_at: NOW,
    blocks: [
      stateBlock('running', 1, null),
      stateBlock('corrected', 2, completed()),
      stateBlock('empty', 3, result('empty')),
      stateBlock('failed', 4, result('failed', 'runner_unavailable')),
      stateBlock('timeout', 5, result('failed', 'timeout')),
      // Kept as calculated with nothing to show, as a code that showed nothing was kept before: the Hub now answers
      // its recalculation as a failure (`recalculated`).
      stateBlock('nothing', 6, result('done')),
    ],
  };
}

/** What the Hub answers a block's recalculation: a code that shows nothing fails. */
function recalculated(id: string, blockId: string): Record<string, unknown> | undefined {
  const current = (detail(id).blocks as { id: string }[]).find((block) => block.id === blockId);
  return blockId === 'nothing' ? { ...current, result: result('failed', 'code_error') } : current;
}

/** Its own calculation failed: Retry asks for the block again from its request and its data, never the same code. */
async function askedAgain(page: Page, id: string): Promise<void> {
  const asked: unknown[] = [];
  await page.route(/\/api\/reports\/blocks\/run$/, async (route) => {
    asked.push(route.request().postDataJSON());
    const block = { ...stateBlock('nothing', 6, completed()), report_id: id, told: '{"ok": true}', report_period: THIS_MONTH };
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(block) });
  });
  await expect(testid(page, 'block-nothing-retry')).toHaveCount(0);
  await testid(page, 'block-nothing-again').click();
  await expect(testid(page, 'block-nothing-error')).toHaveCount(0);
  expect(asked).toEqual([
    { report_id: id, block_id: 'nothing', request: 'Sales to compare with the expenses', sources: [{ key: SALES_SOURCE.key, params: SALES_SOURCE.params }], again: true },
  ]);
  await page.unroute(/\/api\/reports\/blocks\/run$/);
}

async function captureAt(page: Page, id: string, width: number): Promise<void> {
  const target = ['cannot', 'no-block', 'quota'].includes(id)
    ? testid(page, `notebook-${id}`)
    : page.locator(`[data-block-id="${id}"]`);
  await target.scrollIntoViewIfNeeded();
  await captureReports(page, `reports-${id}-${width}`, 'light');
  await captureReports(page, `reports-${id}-${width}`, 'dark');
}

async function statesFlow(browser: Browser, size: (typeof REPORT_SIZES)[number]): Promise<void> {
  test.setTimeout(240_000);
  const { context, page } = await localOwner(browser, size);
  let release = () => {};
  let opened = false;
  try {
    const created = await api<{ id: string }>(context, A, 'POST', '/reports/reports', { sources: [{ key: 'sales', params: {} }] });
    expect(created.status).toBe(201);
    const id = created.data.id;
    const saved = await api(context, A, 'POST', '/reports/reports/save', { id, title: 'Sales review' });
    expect(saved.status).toBe(200);
    await page.goto(`${A}/reports/reports`);
    await expect(testid(page, 'reports-list-row').and(page.locator(`[data-id="${id}"]`))).toBeVisible();
    await captureReports(page, `reports-table-${size.width}`, 'light');
    await captureReports(page, `reports-table-${size.width}`, 'dark');
    await page.route(/\/api\/reports\/reports\/detail(?:\?.*)?$/, (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(detail(id)) }));
    await page.route(/\/api\/reports\/blocks\/recalculate$/, async (route) => {
      const asked = route.request().postDataJSON() as { id: string };
      if (asked.id === 'running' && !opened) await new Promise<void>((resolve) => (release = resolve));
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(recalculated(id, asked.id)) });
    });
    await page.goto(`${A}/reports/reports/${id}`);
    // Every block shows its steps from the moment the report opens, while the first one is still calculating.
    for (const block of ['running', 'corrected', 'empty', 'failed', 'timeout', 'nothing']) {
      await expect(page.locator(`[data-block-id="${block}"]`)).toHaveAttribute('aria-busy', 'true');
    }
    await captureAt(page, 'running', size.width);
    opened = true;
    release();
    await expect(page.locator('[data-testid="block-corrected-error"]')).toHaveCount(0);
    await captureAt(page, 'corrected', size.width);
    await captureAt(page, 'empty', size.width);
    // The function did not answer: Retry calculates the same again.
    await expect(testid(page, 'block-failed-retry')).toBeVisible();
    await captureAt(page, 'failed', size.width);
    await expect(testid(page, 'block-nothing-error')).toContainText('This block could not be calculated.');
    await captureAt(page, 'nothing', size.width);
    await askedAgain(page, id);

    const turn = playedTurn(page);
    turn.script.push(asks(call('cannot-1', 'cannot_answer', { request: 'Weather tomorrow' })), says('No business data answers that.'));
    await askNotebook(page, 'Weather tomorrow');
    await expect(testid(page, 'notebook-cannot')).toBeVisible();
    await captureAt(page, 'cannot', size.width);
    // Answered in words alone: said under what was asked, with the suggestions, also where the conversation is hidden.
    turn.script.push(says('You sold €471.30 this month.'));
    await askNotebook(page, 'How much did I sell this month?');
    await expect(testid(page, 'notebook-no-block')).toBeVisible();
    await expect(testid(page, 'notebook-notice-suggestion-0')).toBeVisible();
    await captureAt(page, 'no-block', size.width);
    turn.script.push('data: {"type":"error","code":"assistant.quota_exceeded","used":30,"limit":30,"resets_at":"2027-01-01","demo":false}\n\n');
    await askNotebook(page, 'Sales by hour');
    await expect(testid(page, 'notebook-quota')).toBeVisible();
    await captureAt(page, 'quota', size.width);
  } finally {
    if (!opened) release();
    await context.close();
  }
}

test.beforeAll(prepareReportShots);

for (const size of REPORT_SIZES) {
  test(`REPORTS-F01 — block states at ${size.width}`, async ({ browser }) => {
    await statesFlow(browser, size);
  });
}
