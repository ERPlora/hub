// flow: SALE-F18
// A waiter with the role erplora.com gives (Employee) asks the assistant of the browser to delete an open check with no
// table whose coffee is already in the kitchen. They may not void it on their own, so the card of the plain void never
// comes up: the model hears beforehand that it needs a manager's approval and by which write, and that write's card,
// once confirmed, opens «An approval is needed», which the owner approves with their PIN on the waiter's device, as on
// the till. The model is a script (assistant-browser-script.ts); the check, the approval and the database are the
// stack's own.
import { expect, type Page, test } from '@playwright/test';

import { approvalDialog, forgetThePinAndTheApprovalsSince, ownerApproves, ownerChoosesPin } from './approval-helpers';
import { openBrowserAssistant, scripted, type Turn } from './assistant-browser-script';
import { askForACard, card, decide, lastAnswer, receipts } from './assistant-panel';
import { api } from './hub-api';
import { cleanInventory, createProduct } from './inventory-helpers';
import { login } from './login';
import { psql } from './psql';
import { cleanSales, stamp } from './sale-helpers';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

const SKU = `E2E-AVO-${stamp()}`;
const VOID_ORDERED = 'sale.order.void_ordered';
/** What the model hears instead of the plain void's card: the write whose card asks for a manager's approval. */
const MANAGER_APPROVES =
  "The person may do this with a manager's approval: tell them in one sentence that a manager will have to approve it and, in the " +
  `same turn, send the same input with \`${VOID_ORDERED}\`, whose card asks for that approval.`;

let waiter: Page | undefined;
let owner: Page | undefined;
let started = '';
let checkId = '';

test.beforeAll(async ({ browser }) => {
  started = psql('SELECT now()::text');
  forgetThePinAndTheApprovalsSince(started, VOID_ORDERED);
  owner = await (await browser.newContext()).newPage();
  await login(owner, A, '/');
  await createProduct(owner.context(), { name: 'E2E Café solo', sku: SKU, price: 150, tax_category_key: 'product.generic' });
  // The waiter enters while nobody of the business has a PIN: a PIN turns the next way in into the PIN pad.
  waiter = await (await browser.newContext()).newPage();
  await login(waiter, A, '/', EMPLOYEE);
  const opened = await api<{ id: string }>(waiter.context(), A, 'POST', '/sale/orders', { lines: [{ product: SKU }] });
  expect(opened.status, JSON.stringify(opened.data)).toBe(201);
  checkId = opened.data.id;
  const fired = await api(waiter.context(), A, 'POST', '/sale/orders/fire', { order_id: checkId });
  expect(fired.status, JSON.stringify(fired.data)).toBe(200);
  await ownerChoosesPin(owner.context());
});

test.afterAll(async () => {
  forgetThePinAndTheApprovalsSince(started, VOID_ORDERED);
  await waiter?.context().close();
  await owner?.context().close();
  cleanSales();
  cleanInventory();
});

/** What the tools answered the model, in the round `at` received. */
const heardIn = (seen: Turn[], at: number): unknown[] =>
  seen[at].messages.filter(({ role }) => role === 'tool').map(({ content }) => JSON.parse(String(content)));

test('SALE-F18 — a waiter who asks the assistant to delete a check with a coffee sent to the kitchen gets it approved by a manager', async () => {
  const page = waiter!;
  const input = { order_id: checkId };
  const seen = await scripted(page, [
    [['hub_write', { operation: 'sale.order.void', input, summary: 'Eliminar la cuenta del café' }]],
    [['hub_write', { operation: VOID_ORDERED, input, summary: 'Eliminar la cuenta del café con la aprobación de un encargado' }]],
  ]);
  await openBrowserAssistant(page);

  await askForACard(page, 'Elimina la cuenta que tengo abierta con el café, se han ido');
  await expect(card(page)).toContainText('What will be done: Eliminar la cuenta del café con la aprobación de un encargado');
  expect(heardIn(seen, 1)).toEqual([
    {
      error: { code: 'permission_denied', message: expect.any(String) },
      card_shown: false,
      note: MANAGER_APPROVES,
    },
  ]);
  await expect(receipts(page)).toHaveCount(0);

  await card(page).locator('[data-testid="assistant-confirm-input"] input').fill('confirm');
  await decide(page, 'submit');
  await expect(approvalDialog(page)).toBeVisible();
  expect(psql(`select status from sale_order where id = '${checkId}'`)).toBe('open');
  await ownerApproves(page);

  await expect(approvalDialog(page)).toBeHidden();
  await expect(lastAnswer(page)).toContainText('Listo.');
  await expect(receipts(page)).toHaveCount(1);
  await expect(receipts(page)).toContainText('Done:');
  expect(psql(`select status from sale_order where id = '${checkId}'`)).toBe('voided');
  expect(psql(`select way from base_approval where operation = '${VOID_ORDERED}' and created_at >= '${started}'`)).toBe('pin');
});
