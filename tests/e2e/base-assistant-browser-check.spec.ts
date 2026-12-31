// What the Hub already knows against a write never reaches the card of the assistant of the browser (BASE-F144): the
// person confirms nothing, and the model hears why. The model is a script (assistant-browser-script.ts); the API, the
// check and the database are the stack's own.
import { expect, test } from '@playwright/test';

import { scripted } from './assistant-browser-script';
import { ask, card, lastAnswer, openBrowserPanelAtHome, receipts } from './assistant-panel';
import { api } from './hub-api';
import { login } from './login';
import { A } from './stack';

test('BASE-F144 — a write its app refuses beforehand shows no card and changes nothing', async ({ page, context }) => {
  const name = `Mesa doble ${Date.now().toString(36)}`;
  await login(page, A, '/');
  for (const end of ['uno', 'dos']) await api(context, A, 'POST', '/demo/items', { name: `${name} ${end}` });
  const seen = await scripted(page, [[['hub_write', { operation: 'demo.item.delete', input: { called: name }, summary: `Delete ${name}` }]]]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openBrowserPanelAtHome(page);

  await ask(page, `Borra ${name}`);
  await expect(lastAnswer(page)).toContainText('Listo.');
  await expect(card(page)).toHaveCount(0);
  await expect(receipts(page)).toHaveCount(0);
  const heard = seen.at(-1)!.messages.filter(({ role }) => role === 'tool').map(({ content }) => String(content));
  expect(JSON.parse(heard[0])).toMatchObject({ error: { code: 'demo.item_ambiguous' }, card_shown: false });
  const { data } = await api<{ rows: unknown[] }>(context, A, 'GET', `/demo/items?search=${encodeURIComponent(name)}`);
  expect(data.rows).toHaveLength(2);
});
