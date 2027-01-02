// The CSV an export gives in the assistant's chat: asked for the menu or the customers as a CSV, the owner gets
// «Descargar <file>» under the answer, the same file the screen's export button saves, and the model never had it to
// paste (it hears the file's name only); after the page reloads, the answer says the file is gone and how to get it
// again. The model is a script here, in the page's requests; the API and the files are the stack's own.
// What this file creates is named «E2E …» and goes away; the apps it turns on are turned off again.
// flow: INVENTORY-F11 CUSTOMER-F09 BASE-F112 BASE-F144
import { readFileSync } from 'node:fs';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { psql } from './psql';
import { A } from './stack';
import { answers, ask, assistantsSaid, leave, openPanelAtTheDesk, ownerIn, shots, signedInWith } from './assistant-panel';
import { cleanInventory, createProduct, stamp } from './inventory-helpers';
import { asks, call, playedTurn, says } from './played-turn';

const TAG = 'E2E Handed';
const NEEDED = ['tax', 'inventory', 'customer'];
let turnedOn: string[] = [];

function cleanUp(): void {
  cleanInventory();
  psql(`delete from customer_activity where customer_id in (select id from customer_customer where name like '${TAG}%'); delete from customer_customer where name like '${TAG}%'`);
}

test.beforeAll(async ({ browser }) => {
  const signedIn = await signedInWith(browser, NEEDED);
  turnedOn = signedIn.turnedOn;
  await signedIn.context.close();
});
test.beforeEach(cleanUp);
test.afterAll(async ({ browser }) => {
  cleanUp();
  await leave((await signedInWith(browser, [])).context, turnedOn);
});

const fileUnder = (page: Page) => answers(page).last().locator('[data-testid="assistant-file"]');

/** What the browser saves when the person taps the file under the last answer: its name and its text. */
async function downloaded(page: Page): Promise<{ name: string; text: string }> {
  const download = page.waitForEvent('download');
  await fileUnder(page).click();
  const saved = await download;
  return { name: saved.suggestedFilename(), text: readFileSync(await saved.path(), 'utf8') };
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

/** The assistant of the browser, its model played by the spec (`turn.script`), with the panel open at a computer's size. */
async function scriptedPanel(page: Page) {
  await assistantsSaid(page, { assistant_browser: true });
  const turn = playedTurn(page);
  await openPanelAtTheDesk(page);
  return turn;
}

test('BASE-F112 — after the page reloads, a file the assistant gave says it is gone and how to get it again', async ({ browser }) => {
  const [context, page] = await ownerIn(browser, 'es');
  await aMenuAndACustomer(context);
  const turn = await scriptedPanel(page);
  turn.script.push(asks(call('r1', 'hub_read', { operation: 'inventory.product.export', input: {} })), says('Aquí tienes la carta.'));
  await ask(page, 'Sácame la carta entera en un CSV');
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
  const turn = await scriptedPanel(page);
  turn.script.push(
    asks(call('r1', 'hub_read', { operation: 'inventory.product.export', input: {} })),
    says('Aquí tienes la carta.'),
    asks(call('r2', 'hub_read', { operation: 'customer.customer.export', input: {} })),
    says('Aquí tienes los clientes.'),
  );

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
