// flow: REPORTS-F02
import { expect, test } from '@playwright/test';

import { appsOnForTheFile } from './local-owner-apps';
import { asks, call, playedTurn, says } from './played-turn';
import { answerBlock, askNotebook, newNotebook } from './reports-blocks';
import { localOwner } from './reports-local-auth';

type RunBlock = { name: string; parameters: { $defs: { SourceIn: { properties: { key: { oneOf: { const: string }[] } } } } } };

const REPORTS_OWN = ['sales', 'sale_lines', 'products', 'customers', 'invoices', 'cash_sessions'];

appsOnForTheFile(['invoice', 'expense']);

test('REPORTS-F02 — a new notebook offers the assistant the lists of every app on: the invoices against the expenses give a block', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1280, height: 900 });
  try {
    await newNotebook(page);
    const runs: { report_id: string; sources: { key: string }[] }[] = [];
    await page.route('**/api/reports/blocks/run', async (route) => {
      const body = route.request().postDataJSON() as (typeof runs)[number];
      runs.push(body);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answerBlock(body.report_id)) });
    });
    const turn = playedTurn(page);
    const sources = [{ key: 'invoices', params: {} }, { key: 'expense.expense.list', params: {} }];
    turn.script.push(asks(call('run-1', 'run_block', { request: 'Invoices against expenses this month', sources })), says('Added the block.'));
    await askNotebook(page, 'Compare the invoices with the expenses of this month');
    await expect(page.locator('[data-block-id="e2e-block"]')).toBeVisible();
    // Reports declares no list of Expenses: the server offers it because the app is on and the owner reads it.
    const run = turn.bodies[0].page_tools?.find((tool) => tool.name === 'run_block') as RunBlock;
    const offered = run.parameters.$defs.SourceIn.properties.key.oneOf.map((choice) => choice.const);
    expect(offered.slice(0, REPORTS_OWN.length)).toEqual(REPORTS_OWN);
    expect(offered).toContain('expense.expense.list');
    expect(runs.map((body) => body.sources.map((source) => source.key))).toEqual([['invoices', 'expense.expense.list']]);
  } finally {
    await context.close();
  }
});
