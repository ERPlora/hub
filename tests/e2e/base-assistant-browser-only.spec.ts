// flow: BASE-F144 REPORTS-F02
// Where the chat does not run on the server, the assistant that works from the browser is the only one (BASE-F144):
// the bar has one button, the assistant's sparkles; a read and a write with its card go through the page and the
// API; a report's notebook asks through it and keeps its block; and the page never posts to the server's turn. The
// model is a script in the page's requests. The server's turn itself answers 403 only in a stack run with
// ASSISTANT_SERVER_CHAT_ENABLED=false, the last test.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { askForACard, assistantsSaid, card, decide, lastAnswer, panel, receipts, shots } from './assistant-panel';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { login } from './login';
import { asks, call, playedTurn, says } from './played-turn';
import { answerBlock, askNotebook, newNotebook } from './reports-blocks';
import { localOwner } from './reports-local-auth';
import { A } from './stack';

const ONLY = { assistant_browser: true, assistant_server: false };
const BROWSER_TURN = '**/api/assistant/browser/turn';

/** Counts what the page posts to the server's turn, which it must never do here. */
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
  await assistantsSaid(page, ONLY);
  const posted = serverTurns(page);
  const turn = playedTurn(page, BROWSER_TURN);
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
    await assistantsSaid(page, ONLY);
    const posted = serverTurns(page);
    const turn = playedTurn(page, BROWSER_TURN);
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

test('BASE-F144 — where the stack runs the chat off the server, its turn answers 403 and the bar has the one assistant', async ({ page, context }) => {
  await login(page, A, '/');
  const home = JSON.parse((await page.locator('#hub-home').textContent()) ?? '{}') as { assistant_server?: boolean; assistant_browser?: boolean };
  test.skip(home.assistant_server !== false, 'this stack runs the chat on the server (ASSISTANT_SERVER_CHAT_ENABLED is on)');
  const refused = await api<{ error: { code: string } }>(context, A, 'POST', '/assistant/turn', { messages: [{ role: 'user', content: 'Hola' }] });
  expect([refused.status, refused.data.error.code]).toEqual([403, 'base.assistant_server_off']);
  expect(home.assistant_browser).toBe(true);
  await expect(page.getByTestId('assistant-button')).toBeVisible();
  await expect(page.getByTestId('assistant-button-browser')).toHaveCount(0);
});
