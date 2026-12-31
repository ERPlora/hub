// The CSV an export gives in the assistant's chat: asked for the menu, the customers or the month's clock-ins as a CSV,
// the owner gets «Descargar <file>» under the answer, the same file the screen's export button saves, and the model
// never had it to paste (it hears the file's name only). End to end with the stack's SaaS gateway and the e2e's provider
// (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded with it (README of this folder, «El
// asistente»). The assistant that works from the browser gives it the same way, with its model played by the spec.
// What this file creates is named «E2E …» and goes away; the apps it turns on are turned off again.
// flow: INVENTORY-F11 CUSTOMER-F09 ATTENDANCE-F10 BASE-F112 BASE-F144
import { readFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';
import { cardSpec } from './assistant-card-helpers';
import { answers, ask, assistantsSaid, openPanelAtTheDesk, ownerIn, shots } from './assistant-panel';
import { cleanInventory, createProduct, stamp } from './inventory-helpers';
import { asks, call, playedTurn, says } from './played-turn';

const TAG = 'E2E Handed';
const CLOCKED = 'E2EHanded';
const CLOCKED_DAYS = `select id from attendance_record where member_id in (select id from staff_member where first_name = '${CLOCKED}')`;

cardSpec(['tax', 'inventory', 'customer', 'staff', 'attendance'], () => {
  cleanInventory();
  psql(`delete from customer_activity where customer_id in (select id from customer_customer where name like '${TAG}%'); delete from customer_customer where name like '${TAG}%'`);
  psql(
    [
      `delete from attendance_break where record_id in (${CLOCKED_DAYS})`,
      `delete from attendance_record where id in (${CLOCKED_DAYS})`,
      `delete from staff_member where first_name = '${CLOCKED}'`,
    ].join('; '),
  );
});

const fileUnder = (page: Page) => answers(page).last().locator('[data-testid="assistant-file"]');

/** What the browser saves when the person taps the file under the last answer: its name and its text. */
async function downloaded(page: Page): Promise<{ name: string; text: string }> {
  const download = page.waitForEvent('download');
  await fileUnder(page).click();
  const saved = await download;
  return { name: saved.suggestedFilename(), text: readFileSync(await saved.path(), 'utf8') };
}

/** The conversation the panel sends with its next question: what the model may read of the earlier rounds. */
async function nextQuestionSends(page: Page): Promise<string> {
  const sent = page.waitForRequest((request) => request.url().endsWith('/api/assistant/turn') && request.method() === 'POST');
  await ask(page, 'hola');
  return (await sent).postData() ?? '';
}

/** The file of an export asked for with `question`: under the answer as `name`, it downloads as its screen's button saves
 *  it (`saved`) and holds `within`; the pointer then leaves the button it tapped, so the captures show it at rest. */
async function fileUnderTheAnswer(page: Page, asked: { question: string; name: string; saved: string; within: string }) {
  await ask(page, asked.question);
  await expect(fileUnder(page)).toHaveText(asked.name);
  await expect(fileUnder(page)).toHaveAccessibleName(`Descargar ${asked.name}`);
  const file = await downloaded(page);
  expect(file).toEqual({ name: asked.name, text: asked.saved });
  expect(file.text).toContain(asked.within);
  await page.mouse.move(0, 0);
}

/** The menu as the Products button saves it. */
const savedMenu = async (context: BrowserContext): Promise<string> =>
  (await api<{ content: string }>(context, A, 'GET', '/inventory/products/export')).data.content;

/** A CSV as the Customers and the Records buttons save it, with the mark Excel needs to read it as UTF-8. */
const savedCsv = async (context: BrowserContext, path: string): Promise<string> =>
  `\uFEFF${(await api<{ csv: string }>(context, A, 'GET', path)).data.csv}`;

async function aMenuAndACustomer(context: BrowserContext): Promise<{ dish: string; email: string }> {
  const tag = stamp();
  const dish = `E2E Croquetas ${tag}`;
  await createProduct(context, { name: dish, sku: `E2E-CR-${tag}` });
  const email = `handed-${tag.toLowerCase()}@example.com`;
  const created = await api(context, A, 'POST', '/customer/customers', { name: `${TAG} ${tag}`, email });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  return { dish, email };
}

test('BASE-F112 — the menu and the customers asked as a CSV come to download under the answers, as the screens give them', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const { dish, email } = await aMenuAndACustomer(context);
  await openPanelAtTheDesk(page);

  const menu = { name: 'inventario-productos.csv', saved: await savedMenu(context), within: dish };
  await fileUnderTheAnswer(page, { question: 'E2E-ASK inventory__product__export {}', ...menu });
  await shots(page, 'BASE-G-handed-file', () => expect(fileUnder(page)).toBeVisible());

  await page.setViewportSize({ width: 1440, height: 900 });
  const customers = { name: 'clientes.csv', saved: await savedCsv(context, '/customer/customers/export'), within: email };
  await fileUnderTheAnswer(page, { question: 'E2E-ASK customer__customer__export {}', ...customers });

  const sends = await nextQuestionSends(page);
  expect(sends).toContain('inventario-productos.csv');
  expect(sends).not.toContain(dish);
  expect(sends).not.toContain(email);
  await context.close();
});

/** A working day of a person of the team, clocked in and out through Time clock's API: its month, as the export names it. */
async function aClockedDay(context: BrowserContext): Promise<{ date_from: string; date_to: string; month: string }> {
  const created = await api<{ id: string }>(context, A, 'POST', '/staff/members', { first_name: CLOCKED, last_name: 'Ruiz' });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  for (const path of ['/attendance/clock_in', '/attendance/clock_out']) {
    expect((await api(context, A, 'POST', path, { member_id: created.data.id })).status, path).toBe(200);
  }
  const month = psql(`select to_char(work_date, 'YYYY-MM') from attendance_record where id in (${CLOCKED_DAYS})`).trim();
  const [year, number] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { date_from: `${month}-01`, date_to: `${month}-${last}`, month };
}

test('BASE-F112 — the month’s clock-ins asked in a file come to download under the answer, as Records gives them', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const { month, ...range } = await aClockedDay(context);
  await openPanelAtTheDesk(page);

  // The file is named in the language of whoever exports, as Records names it.
  const name = `control-horario-${month}.csv`;
  const saved = await savedCsv(context, `/attendance/records/export?${new URLSearchParams(range)}`);
  await fileUnderTheAnswer(page, { question: `E2E-ASK attendance__record__export ${JSON.stringify(range)}`, name, saved, within: `${CLOCKED} Ruiz` });
  await shots(page, 'BASE-G-handed-file-attendance', () => expect(fileUnder(page)).toBeVisible());

  await page.setViewportSize({ width: 1440, height: 900 });
  const sends = await nextQuestionSends(page);
  expect(sends).toContain(name);
  expect(sends).not.toContain(`${CLOCKED} Ruiz`);
  await context.close();
});

test('BASE-F112 — after the page reloads, a file the assistant gave says it is gone and how to get it again', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  await aMenuAndACustomer(context);
  await openPanelAtTheDesk(page);
  await ask(page, 'E2E-ASK inventory__product__export {}');
  await expect(fileUnder(page)).toBeVisible();

  await page.reload();
  await openPanelAtTheDesk(page);
  const gone = answers(page).last().locator('[data-testid="assistant-file-gone"]');
  await expect(gone).toHaveText('El fichero «inventario-productos.csv» ya no está aquí: pídelo otra vez para descargarlo.');
  await expect(fileUnder(page)).toHaveCount(0);
  await shots(page, 'BASE-G-handed-file-gone', () => expect(gone).toBeVisible());
  await context.close();
});

test('BASE-F144 — the assistant of the browser gives the menu and the customers asked as a CSV to download under its answers, and its model never hears them', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  const { dish, email } = await aMenuAndACustomer(context);
  await assistantsSaid(page, { assistant_browser: true, assistant_server: false });
  const turn = playedTurn(page, '**/api/assistant/browser/turn');
  turn.script.push(
    asks(call('r1', 'hub_read', { operation: 'inventory.product.export', input: {} })),
    says('Aquí tienes la carta.'),
    asks(call('r2', 'hub_read', { operation: 'customer.customer.export', input: {} })),
    says('Aquí tienes los clientes.'),
  );
  await openPanelAtTheDesk(page);

  const menu = { name: 'inventario-productos.csv', saved: await savedMenu(context), within: dish };
  await fileUnderTheAnswer(page, { question: 'Sácame la carta entera en un CSV', ...menu });
  const customers = { name: 'clientes.csv', saved: await savedCsv(context, '/customer/customers/export'), within: email };
  await fileUnderTheAnswer(page, { question: 'Sácame todos los clientes en un CSV', ...customers });
  const heard = JSON.stringify(turn.bodies.at(-1)?.messages);
  expect(heard).toContain('inventario-productos.csv');
  expect(heard).toContain('clientes.csv');
  expect(heard).not.toContain(dish);
  expect(heard).not.toContain(email);
  await shots(page, 'BASE-F144-handed-file', () => expect(fileUnder(page)).toBeVisible());
  await context.close();
});
