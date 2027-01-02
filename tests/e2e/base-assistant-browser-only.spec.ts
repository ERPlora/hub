// flow: BASE-F144 REPORTS-F02
// The assistant that works from the browser is the Hub's only chat (BASE-F144): the bar has one button, the
// assistant's sparkles; a read and a write with its card go through the page and the API; a report's notebook asks
// through it and keeps its block; and the page never posts to the route of the chat the Hub ran on its server, which it
// no longer has. The model is a script in the page's requests.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { askForACard, assistantsSaid, card, decide, lastAnswer, panel, receipts, shots } from './assistant-panel';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { asks, call, playedTurn, says } from './played-turn';
import { answerBlock, askNotebook, newNotebook } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const ON = { assistant_browser: true };

/** Counts what the page posts to the route of the chat the Hub ran on its server, which it must never do. */
function serverTurns(page: Page): () => number {
  let posted = 0;
  void page.route('**/api/assistant/turn', async (route) => {
    posted += 1;
    await route.abort();
  });
  return () => posted;
}

const named = async (context: BrowserContext, name: string): Promise<number> =>
  (await api<{ rows: unknown[] }>(context, A, 'GET', `/demo/items?search=${encodeURIComponent(name)}`)).data.rows.length;

appsOnForTheFile(['sale', 'reports']);

test('BASE-F144 — the only assistant: one button with the sparkles, a read and a write with its card, nothing to the server’s turn', async ({ page, context }) => {
  const name = `Mesa solo navegador ${Date.now().toString(36)}`;
  await login(page, A, '/');
  await assistantsSaid(page, ON);
  const posted = serverTurns(page);
  const turn = playedTurn(page);
  turn.script.push(
    asks(call('r1', 'hub_read', { operation: 'demo.item.list', input: { search: name } })),
    asks(call('w1', 'hub_write', { operation: 'demo.item.create', input: { name }, summary: 'A new item for the garden' })),
    says('Listo.'),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${A}/`);
  const button = page.getByTestId('assistant-button');
  await expect(button).toHaveAttribute('title', 'Assistant');
  await expect(button.locator('ion-icon')).toHaveAttribute('name', 'sparkles-outline');
  await expect(page.getByTestId('assistant-button-browser')).toHaveCount(0);
  await button.click();
  await expect(panel(page)).toBeVisible();
  await expect(panel(page).locator('.assistant-title ion-icon')).toHaveAttribute('name', 'sparkles-outline');

  await askForACard(page, `Crea ${name}`);
  await expect(card(page)).toContainText(`Create in Demo: A new item for the garden Name: ${name}`);
  await decide(page, 'submit');
  await expect(lastAnswer(page)).toContainText('Listo.');
  await expect(receipts(page).last()).toContainText('Done: Create in Demo');
  expect(await named(context, name)).toBe(1);
  const heard = turn.bodies[1].messages.filter(({ role }) => role === 'tool').map(({ content }) => JSON.parse(String(content)));
  expect(heard).toEqual([expect.objectContaining({ operation: 'demo.item.list', result: expect.objectContaining({ rows: [] }) })]);
  expect(posted()).toBe(0);
  await shots(page, 'BASE-F144-ONLY');
});

test('BASE-F144 — the only assistant: a report’s notebook asks through it, with its own tools, and keeps its block', async ({ browser }) => {
  const { context, page } = await localOwner(browser, { width: 1440, height: 900 });
  try {
    await assistantsSaid(page, ON);
    const posted = serverTurns(page);
    const turn = playedTurn(page);
    const asked: { report_id: string; for_call?: { continuation: string; call_id: string } }[] = [];
    await page.route('**/api/reports/blocks/run', async (route) => {
      const body = route.request().postDataJSON() as (typeof asked)[number];
      asked.push(body);
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(answerBlock(body.report_id)) });
    });
    await page.reload();
    turn.script.push(asks(call('run-1', 'run_block', { request: 'Sales this month', sources: [{ key: 'sales', params: {} }] })), says('Added the sales block.'));
    await newNotebook(page);
    await askNotebook(page, 'Sales this month');
    await expect(page.locator('[data-block-id="e2e-block"]')).toBeVisible();
    expect(turn.offered(0)).toEqual(expect.arrayContaining(['run_block', 'cannot_answer']));
    expect(asked[0].for_call).toEqual({ continuation: 'next', call_id: 'run-1' });
    expect(posted()).toBe(0);
  } finally {
    await context.close();
  }
});
