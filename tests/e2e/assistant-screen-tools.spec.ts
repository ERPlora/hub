// The assistant's two tools of the screen, with no model: built in the page from their module with the app's own router,
// as the assistant gets them, and called as it calls them. A reservation is booked on «New reservation» (the spec
// presses «Reserve», as the person) and found in the database; an answer is written in a Chat conversation and left
// unsent. What the tools answered is printed, for the record of what the model hears.
import { expect, type Page, test } from '@playwright/test';

import { chatSpec, composerBox, conversationWindow, sendButton, teamAt, visitorWrites } from './chat-helpers';
import { psql } from './psql';
import { openTheBookAroundTheFile, SOON, TAG } from './reservation-book-helpers';
import { ownerPage } from './service-helpers';
import { STACK } from './stack';

test.describe.configure({ mode: 'serial' });

openTheBookAroundTheFile();
chatSpec();

/** The module as Vite serves it to the page (the stack runs the app from its sources). */
const MODULE = `http://localhost:${STACK.vitePort}/static/spa/base/frontend/lib/screen/tools.ts`;

interface Numbered {
  n: number;
  label: string;
}
interface Reading {
  title: string;
  window?: true;
  forms?: { fields: (Numbered & { kind: string })[]; buttons: Numbered[] }[];
  fields?: (Numbered & { kind: string })[];
  buttons: Numbered[];
  rows?: { n: number; text: string }[];
  text?: string;
}
interface Filled {
  fields: { field: number; label?: string; status: string; value?: unknown }[];
}

type Driven = Window & {
  __screenModule?: { screenTools: (router: unknown) => { name: string; run: (args: object, signal: AbortSignal, call: object) => Promise<unknown> }[] };
  __screen?: (name: string, args: object) => Promise<unknown>;
};

/** The two tools in the page: the module imported as a string, so the spec's own build leaves the `import()` alone. */
async function withScreenTools(page: Page): Promise<void> {
  await page.evaluate(`import(${JSON.stringify(MODULE)}).then((module) => { window.__screenModule = module; })`);
  await page.evaluate(() => {
    const driven = window as Driven;
    const app = (document.querySelector('#app') as Element & { __vue_app__: { config: { globalProperties: { $router: unknown } } } }).__vue_app__;
    const tools = driven.__screenModule!.screenTools(app.config.globalProperties.$router);
    const call = { call_id: 'e2e', continuation: null, confirm: async () => ({ approved: false }), read: [], attached: false };
    driven.__screen = (name, args) => tools.find((tool) => tool.name === name)!.run(args, new AbortController().signal, call);
  });
}

async function use<T = Reading>(page: Page, name: string, args: object = {}): Promise<T> {
  const answer = await page.evaluate(([tool, given]) => (window as Driven).__screen!(tool, given), [name, args] as const);
  console.log(`${name} ${JSON.stringify(args)} → ${JSON.stringify(answer).length} characters: ${JSON.stringify(answer)}`);
  return answer as T;
}

const everyField = (reading: Reading) => [...(reading.fields ?? []), ...(reading.forms ?? []).flatMap((form) => form.fields)];
const everyButton = (reading: Reading) => [...reading.buttons, ...(reading.forms ?? []).flatMap((form) => form.buttons)];

function named<T extends Numbered>(list: T[], label: RegExp): T {
  const found = list.find((one) => label.test(one.label));
  if (!found) throw new Error(`no ${label} in ${list.map((one) => one.label).join(' | ')}`);
  return found;
}

test('on «New reservation», the tools open the window and fill it; the person presses «Reserve» and it is booked', async ({ browser }) => {
  test.setTimeout(180_000);
  const guest = `${TAG} Screen Marta`;
  const { context, page } = await ownerPage(browser, '/');
  try {
    await withScreenTools(page);
    const list = await use(page, 'screen_read', { route: '/reservation/reservations' });
    const form = await use(page, 'screen_read', { press: named(everyButton(list), /^new reservation$/i).n });
    expect([form.window, form.title]).toEqual([true, 'New reservation']);
    const fields = everyField(form);
    const filled = await use<Filled>(page, 'screen_fill', {
      fields: [
        { field: named(fields, /^name$/i).n, value: guest },
        { field: named(fields, /^phone$/i).n, value: '600111222' },
        { field: named(fields, /^date$/i).n, value: SOON.date },
        { field: named(fields, /^time$/i).n, value: SOON.time },
        { field: named(fields, /^party$/i).n, value: 4 },
      ],
    });
    expect(filled.fields.map(({ label, status }) => [label, status])).toEqual([
      ['Name', 'set'],
      ['Phone', 'set'],
      ['Date', 'set'],
      ['Time', 'set'],
      ['Party', 'set'],
    ]);
    await use(page, 'screen_read');
    await page.locator('[data-testid=reservation-form-submit]').click();
    await expect(page.locator('[data-testid=reservation-form]')).toBeHidden();
    const booked = psql(`select guest_name || '|' || date || '|' || to_char(time, 'HH24:MI') || '|' || party_size from reservation_reservation where guest_name = '${guest}' and not is_deleted`);
    console.log(`reservation_reservation: ${booked}`);
    expect(booked).toBe(`${guest}|${SOON.date}|${SOON.time}|4`);
  } finally {
    await context.close();
  }
});

test('in a Chat conversation, the tools write the answer in its box and leave it unsent', async ({ browser }) => {
  test.setTimeout(180_000);
  const email = `screen.${Date.now()}@cliente.example`;
  const reply = 'Hola: esta noche abrimos a las nueve.';
  await visitorWrites(browser, email, '¿A qué hora abrís esta noche?');
  const { page } = await teamAt(browser, '/');
  await withScreenTools(page);
  const list = await use(page, 'screen_read', { route: '/chat/conversations' });
  const row = list.rows?.find(({ text }) => text.includes(email));
  if (!row) throw new Error(`no row of ${email} in ${JSON.stringify(list.rows)}`);
  const talk = await use(page, 'screen_read', { press: row.n });
  expect(talk.text).toContain('¿A qué hora abrís esta noche?');
  const box = named(everyField(talk), /^escribe un mensaje/i);
  const filled = await use<Filled>(page, 'screen_fill', { fields: [{ field: box.n, value: reply }] });
  expect(filled.fields).toEqual([{ field: box.n, label: box.label, status: 'set', value: reply }]);
  const window = conversationWindow(page);
  await expect(composerBox(window)).toHaveValue(reply);
  await expect(sendButton(window)).toBeEnabled();
  expect(psql(`select count(*) from chat_message where text = '${reply}'`)).toBe('0');
});
