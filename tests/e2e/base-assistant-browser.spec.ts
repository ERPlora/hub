// The assistant that works from the browser (BASE-F144), beside the server's: its model asks for an operation and the
// page calls the Hub's API as the person. The model is a script here, in the page's requests: what it asks for, round by
// round. The API, the card and the database are the stack's own.
import { copyFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { openBrowserAssistant, scripted, type Turn } from './assistant-browser-script';
import { ask, askForACard, assistantsSaid, card, confirmationReady, confirmedWithTheWord, decide, freshPage, lastAnswer, panel, receipts, shots } from './assistant-panel';
import { shot } from './captures';
import { CHAT_APPS, conversationOf, forgetChatLimits, visitorWrites } from './chat-helpers';
import { api } from './hub-api';
import { login } from './login';
import { THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

/** What the tools answered the model, in the last round it received. */
const heard = (seen: Turn[]): string[] => seen.at(-1)!.messages.filter(({ role }) => role === 'tool').map(({ content }) => String(content));

/** The captures at the three sizes, kept in the run's own output too: a stack that removes its worktree keeps them. */
async function shotsKept(page: Page, key: string, ready?: () => Promise<void>): Promise<void> {
  await shots(page, key, ready);
  for (const { label } of THREE_SIZES) copyFileSync(shot(`APP-BASE-9-${key}-${label}`), test.info().outputPath(`${key}-${label}.png`));
}

const named = async (context: BrowserContext, name: string): Promise<number> =>
  (await api<{ rows: unknown[] }>(context, A, 'GET', `/demo/items?search=${encodeURIComponent(name)}`)).data.rows.length;

test('BASE-F144 — it describes, reads and writes with the API: the row is there after «Run it» and not after «Cancel»', async ({ page, context }) => {
  const name = `Mesa navegador ${Date.now().toString(36)}`;
  await login(page, A, '/');
  const seen = await scripted(page, [
    [
      ['hub_describe', { app: 'demo', operations: ['demo.item.create'] }],
      ['hub_read', { operation: 'demo.item.list', input: { search: name } }],
    ],
    [['hub_write', { operation: 'demo.item.create', input: { name, note: '2026-12-31' }, summary: 'The item for the garden table' }]],
    [],
    [['hub_write', { operation: 'demo.item.create', input: { name: `${name} no` }, summary: 'An item the person does not want' }]],
  ]);
  await openBrowserAssistant(page);

  await askForACard(page, `Crea ${name}`);
  await expect(card(page)).toContainText(`Create in Demo: The item for the garden table Name: ${name} Note: Dec 31, 2026`);
  expect(await named(context, name)).toBe(0);
  await shotsKept(page, 'BASE-F144-CARD', () => expect(card(page)).toBeVisible());
  await page.setViewportSize({ width: 1440, height: 900 });
  await decide(page, 'submit');
  await expect(lastAnswer(page)).toContainText('Listo.');
  await expect(receipts(page).last()).toContainText('Done: Create in Demo');
  expect(await named(context, name)).toBe(1);
  expect(seen[0].page_tools.map((tool) => tool.name).slice(0, 6)).toEqual(['hub_describe', 'hub_read', 'hub_write', 'hub_find', 'screen_read', 'screen_fill']);
  expect(seen[0].index).toMatch(/^demo: item\(/m);
  // Each app on goes by its id, its name and what it is for, as the Apps screen says them.
  expect(seen[0].index).toMatch(
    /\n\nApps on, by id — the name the person calls each one: what it is for\n(?:.+\n)*demo — Demo: Items with lines that show up on every tablet at once: the platform's reference app\.$/m,
  );
  const [described, read, written] = heard(seen);
  expect(JSON.parse(described)).toMatchObject({ operations: { 'demo.item.create': { kind: 'command' } } });
  expect(JSON.parse(read)).toMatchObject({ operation: 'demo.item.list', result: { rows: [] } });
  expect(JSON.parse(written)).toMatchObject({ operation: 'demo.item.create', result: { name } });

  await askForACard(page, `Crea ${name} no`);
  await decide(page, 'cancel');
  await expect(receipts(page).last()).toContainText('Not done, cancelled: Create in Demo');
  expect(await named(context, `${name} no`)).toBe(0);
  expect(heard(seen).at(-1)).toContain('base.assistant_not_confirmed');
  await shotsKept(page, 'BASE-F144-PANEL');
});

test('BASE-F144 — a dangerous write runs only once the person types the word', async ({ page, context }) => {
  const name = `Mesa borrada ${Date.now().toString(36)}`;
  await login(page, A, '/');
  const { data: item } = await api<{ id: string }>(context, A, 'POST', '/demo/items', { name });
  await scripted(page, [[['hub_write', { operation: 'demo.item.delete', input: { id: item.id }, summary: `Delete ${name}` }]]]);
  await openBrowserAssistant(page);

  await askForACard(page, `Borra ${name}`);
  await expect(card(page)).toContainText(`What will be done: Delete ${name}`);
  await expect(card(page).locator('[data-testid="assistant-confirm-submit"] button')).toBeDisabled();
  await shotsKept(page, 'BASE-F144-DANGER', () => confirmationReady(page));
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await named(context, name)).toBe(1);
  await confirmedWithTheWord(page, 'Listo.');
  await expect(receipts(page).last()).toContainText('Done: Delete in Demo');
  expect(await named(context, name)).toBe(0);
});

test('BASE-F144 — the card names a record by its name though its read has no route of its own', async ({ page, context }) => {
  await login(page, A, '/');
  const { data } = await api<{ rows: { id: string; tax_category_name: string; parent_id: string | null }[] }>(context, A, 'GET', '/tax/rules');
  const rule = data.rows.find(({ parent_id }) => parent_id === null)!;
  await scripted(page, [[['hub_write', { operation: 'tax.rule.deactivate', input: { id: rule.id }, summary: 'Turn the rule off' }]]]);
  await openBrowserAssistant(page);

  await askForACard(page, 'Desactiva esa regla');
  await expect(card(page)).toContainText(`Rule: ${rule.tax_category_name}`);
  await expect(card(page)).not.toContainText(rule.id);
  await shotsKept(page, 'BASE-F144-NAMED', () => expect(card(page)).toBeVisible());
  await page.setViewportSize({ width: 1440, height: 900 });
  await decide(page, 'cancel');
  await expect(receipts(page).last()).toContainText('Not done, cancelled');
});

test('BASE-F144 — a file the person attached is kept in Files by a write that names it', async ({ page, context }) => {
  const name = `albaran-${Date.now().toString(36)}.txt`;
  const text = 'Albarán 27: 4 cajas de tomate\n';
  await login(page, A, '/');
  const upload = { operation: 'base.file.upload', input: { name, content_base64: { $attachment: name } }, summary: `Keep ${name} in Files` };
  const seen = await scripted(page, [[['hub_write', upload]]]);
  await openBrowserAssistant(page);
  await panel(page).locator('[data-testid="assistant-attach-input"]').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
  await expect(panel(page)).toContainText(name);

  await askForACard(page, 'Guarda este albarán');
  await expect(card(page)).toContainText(`File: ${name} (31 B)`);
  await shotsKept(page, 'BASE-F144-FILE', () => expect(card(page)).toBeVisible());
  await page.setViewportSize({ width: 1440, height: 900 });
  await decide(page, 'submit');
  await expect(lastAnswer(page)).toContainText('Listo.');
  expect(JSON.parse(heard(seen)[0])).toMatchObject({ operation: 'base.file.upload', result: { name } });

  const kept = await context.request.get(`${A}/api/files/raw?path=${encodeURIComponent(name)}`);
  expect(await kept.text()).toBe(text);
  await api(context, A, 'POST', '/files/delete', { path: name });
});

test('BASE-F144 — a Chat answer whose key the model does not write goes once, with the key the page puts', async ({ page, context, browser }) => {
  test.setTimeout(180_000);
  const turnedOn: string[] = [];
  await login(page, A, '/');
  await turnOnMissing(context, A, CHAT_APPS, turnedOn);
  try {
    forgetChatLimits();
    const email = `navegador.${Date.now()}@cliente.example`;
    await visitorWrites(browser, email, '¿Abrís esta noche?');
    const conversation = await conversationOf(context, email);
    const text = `Abrimos a las nueve ${Date.now().toString(36)}`;
    const answer = { operation: 'chat.message.send', input: { conversation_id: conversation!.id, text }, summary: `Contestar: ${text}` };
    await assistantsSaid(page, { attempt_keys: { 'chat.message.send': ['client_key'] } });
    const seen = await scripted(page, [[['hub_write', answer]]]);
    await openBrowserAssistant(page);

    await askForACard(page, 'Contéstale que abrimos a las nueve');
    await expect(card(page)).toContainText(`Text: ${text}`);
    await expect(card(page)).not.toContainText('Client key');
    // Sending a Chat answer is a high-risk write: its card asks for the word, as a person types it.
    await confirmedWithTheWord(page, 'Listo.');
    expect(JSON.parse(heard(seen)[0])).toMatchObject({ operation: 'chat.message.send', result: { text } });
    expect(psql(`select count(*) from chat_message where text = '${text}'`)).toBe('1');
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
  }
});

test('BASE-F144 — what the person may not do shows no card and reaches no API: the model hears their role does not let them, and who can', async ({ browser }) => {
  const page = await freshPage(browser, EMPLOYEE);
  const name = `Rol navegador ${Date.now().toString(36)}`;
  const seen = await scripted(page, [[['hub_write', { operation: 'base.role.create', input: { name, based_on: 'employee' }, summary: 'A new role like the employee' }]]]);
  await openBrowserAssistant(page);
  const posted: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/roles') posted.push(request.url());
  });

  // The turn ends with no card waiting for the person's say: «ask» waits for it to end.
  await ask(page, 'Crea un rol');
  await expect(lastAnswer(page)).toContainText('Listo.');
  await expect(card(page)).toBeHidden();
  await expect(receipts(page).last()).toHaveText('Not done, not allowed: Create in ERPlora');
  expect(posted).toEqual([]);
  expect(psql(`select count(*) from base_businessrole where name = '${name}'`)).toBe('0');

  const { instructions } = seen[0];
  expect(instructions).toContain('You talk to the «Employee» of this business.');
  expect(instructions).toContain(
    'Their role does not let them run these writes, and no approval lifts it: when they ask for one, write nothing and show no card, nor do ' +
      'something else in its place. Say in one sentence that their role does not let them and who can, as its line says; offer another way ' +
      'only as a question.',
  );
  expect(instructions).toMatch(/^- the «Owner» or an «Admin» can: .*\bbase\.role\([^)]*\bcreate\b/m);
  expect(heard(seen).map((content) => JSON.parse(content))).toEqual([
    {
      error: {
        code: 'base.assistant_role_denied',
        message:
          "This person's role does not let them run this write, and no approval lifts it: nothing was done and no card was shown. Say so in " +
          'one sentence and who can, as the instructions say, and do not try it again.',
      },
    },
  ]);
  await page.context().close();
});

test('BASE-F144 — where it is off, the bar has the assistant of the server alone', async ({ page }) => {
  await login(page, A, '/');
  await assistantsSaid(page, { assistant_browser: false, assistant_server: true });
  await page.reload();
  await expect(page.getByTestId('assistant-button')).toBeVisible();
  await expect(page.getByTestId('assistant-button-browser')).toHaveCount(0);
});

test('BASE-F144 — an automation is said in the words of its editor, and the key of each step is not on its card', async ({ page, context }) => {
  test.setTimeout(180_000);
  const turnedOn: string[] = [];
  await login(page, A, '/');
  await turnOnMissing(context, A, ['flow', 'task', 'inventory'], turnedOn);
  try {
    const trigger = { kind: 'event', event: 'inventory.stock.threshold_crossed', filter: { 'input.crossing': { eq: 'below' } } };
    const steps = [{ id: 'restock', kind: 'command', operation: 'task.task.create', params: { title: 'Restock {{input.name}}', priority: 'high' } }];
    const input = { name: 'Low stock', trigger, steps };
    await scripted(page, [[['hub_write', { operation: 'flow.flow.create', input, summary: 'Create the low stock automation' }]]]);
    await openBrowserAssistant(page);

    await askForACard(page, 'Avísame cuando quede poco stock');
    const said = ['Kind: Something happens', 'What happens: An item crosses its minimum stock', 'Crossing equal to Low stock', 'Step: Do something'];
    for (const words of [...said, 'Action: Create a task', 'Restock “Name”', 'Priority: High']) await expect(card(page)).toContainText(words);
    for (const code of ['restock', 'threshold_crossed', 'input.', 'Eq:', '{{']) await expect(card(page)).not.toContainText(code);
    await shotsKept(page, 'BASE-F144-AUTOMATION', () => expect(card(page)).toBeVisible());
    await page.setViewportSize({ width: 1440, height: 900 });
    await decide(page, 'cancel');
    await expect(receipts(page).last()).toContainText('Not done, cancelled');
  } finally {
    await turnOffTurnedOn(context, A, turnedOn);
  }
});
