// flow: CHAT-F11 CHAT-F17
// A customer whose personal data the business erases opens the link of her emails again in the browser that already
// followed her conversation with it: the page says the link no longer opens any conversation, with the email above the
// box to start another, and the browser forgets the key; in Spanish, at each size. Her card is erased through the API,
// as «Erase personal data» does, and the worker's relay hands the erasure to the chat.
import { expect, test } from '@playwright/test';

import { atEachSize, chatPage, chatSpec, emailField, emailLink, keptKey, messagesBy, openChat, startChat, teamAt } from './chat-helpers';
import { api } from './hub-api';
import { relayPass } from './outbox-relay';
import { A } from './stack';

test.describe.configure({ mode: 'serial' });

const RUN = Date.now();
const ELENA = { name: `e2e Elena ${RUN}`, email: `elena.${RUN}@cliente.example` };

const run = chatSpec();

test('CHAT-F11: the link of a customer whose data was erased says it opens nothing, also in the browser that followed it', async ({ browser }) => {
  const { context: owner } = await teamAt(browser, '/');
  const card = await api<{ id: string }>(owner, A, 'POST', '/customer/customers', ELENA);
  expect(card.status, JSON.stringify(card.data)).toBe(201);

  const { page } = run.customer;
  await openChat(page);
  await startChat(page, ELENA.email, '¿Tenéis hueco el viernes para un corte?');
  const key = emailLink(ELENA.email);
  await openChat(page, `/${key}`);
  await expect(messagesBy(page, 'customer')).toHaveCount(1);
  expect(await keptKey(page), 'the browser follows the conversation with the link’s key').toBe(key);
  // Away from the page, which no longer reads the conversation every few seconds.
  await page.goto('about:blank');

  const erased = await api(owner, A, 'POST', '/customer/customers/erase', { id: card.data.id, reason: 'Lo pide la clienta' });
  expect(erased.status, JSON.stringify(erased.data)).toBe(200);
  relayPass();

  await openChat(page, `/${key}`);
  const notice = chatPage(page).getByTestId('chat-start-lost');
  await expect(notice).toHaveText('Este enlace ya no abre ninguna conversación. Puedes empezar otra.');
  await expect(messagesBy(page, 'customer')).toHaveCount(0);
  await expect(emailField(page)).toBeVisible();
  expect(await keptKey(page), 'the browser forgets the key of the erased conversation').toBe('');
  await atEachSize(page, 'erased-link', () => expect(notice).toBeVisible());
});
