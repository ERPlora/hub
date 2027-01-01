// The examination of the assistant's scenarios reads a turn of the assistant that works from the browser as the page ran
// it (qa/assistant-scenarios.spec.ts with QA_ASSISTANT_MODE=browser): each read or write of the API by its operation and
// how it ended, the cards the person confirmed, and the rounds and errors on the wire. The model is a script in the
// page's requests (assistant-browser-script.ts); the panel, the API and the database are the stack's own, and the turn
// is followed with the examination's own `converse`.
import { expect, test } from '@playwright/test';

import { type Call, scripted } from './assistant-browser-script';
import { browserTurn } from './assistant-browser-turn';
import { openBrowserPanelAtHome } from './assistant-panel';
import { converse, MAX_ROUNDS } from './assistant-real';
import { wireOf } from './assistant-scenario-wire';
import { api } from './hub-api';
import { login } from './login';
import { A } from './stack';

test('the scenario examination reads a turn of the browser’s assistant by operation, with what the API answered', async ({ page, context }) => {
  const name = `Examen navegador ${Date.now().toString(36)}`;
  await login(page, A, '/');
  await scripted(page, [
    [['hub_read', { operation: 'demo.item.list', input: { search: name } }]],
    // Without its name nobody is asked: the server says so before the card.
    [['hub_write', { operation: 'demo.item.create', input: {}, summary: `Create ${name}` }]],
    [['hub_write', { operation: 'demo.item.create!', input: { name }, summary: `Create ${name}` }]],
  ]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBrowserPanelAtHome(page);

  const bodies: string[] = [];
  const sent: string[] = [];
  const { decided } = await converse(page, `Crea ${name}`, 'confirm', 'browser turn', bodies, sent);
  const turn = browserTurn(`Crea ${name}`, bodies, sent);

  expect(decided).toBe('confirmed');
  expect(turn.assistant).toBe('Listo.');
  expect(turn.calls.map((made) => [made.name, made.outcome, made.code])).toEqual([
    ['demo.item.list', 'ok', ''],
    ['demo.item.create', 'error', 'invalid_payload'],
    ['demo.item.create', 'ok', ''],
  ]);
  expect(turn.calls[2].arguments).toEqual({ name });
  expect(turn.executed.map((ran) => [ran.name, ran.kind, ran.outcome])).toEqual([
    ['demo.item.list', 'query', 'ok'],
    ['demo.item.create', 'command', 'error'],
    ['demo.item.create', 'command', 'ok'],
  ]);
  expect(turn.cards.map((shown) => shown.arguments)).toEqual([{ name }]);
  expect(wireOf(bodies, sent)).toEqual({ rounds: 4, describes: 0, apiErrors: { invalid_payload: 1 } });
  const { data } = await api<{ rows: unknown[] }>(context, A, 'GET', `/demo/items?search=${encodeURIComponent(name)}`);
  expect(data.rows).toHaveLength(1);
});

test('the scenario examination stops a model that keeps calling tools after one message, and fails the turn', async ({ page }) => {
  await login(page, A, '/');
  const read: Call = ['hub_read', { operation: 'demo.item.list', input: {} }];
  await scripted(page, Array.from({ length: MAX_ROUNDS + 2 }, () => [read]));
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBrowserPanelAtHome(page);
  const bodies: string[] = [];
  await expect(converse(page, 'Lista los artículos', 'confirm', 'loop', bodies)).rejects.toThrow(`loop: more than ${MAX_ROUNDS} rounds after one message`);
  expect(bodies.length).toBeGreaterThan(MAX_ROUNDS);
});
