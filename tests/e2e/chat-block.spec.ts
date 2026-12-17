// flow: CHAT-F22
// Blocking a visitor from their conversation, in a hidden Chrome (chat-helpers.ts), with the customer's page open in a
// browser of its own: the team opens the conversation and blocks the visitor from its «⋮» once it says yes, and
// «Bloqueado» shows beside the email and in its row; the customer's page stops letting them write, saying why above
// the box, and another browser that starts a conversation with that email, in capitals, is told so under the email
// field; the team unblocks them from the same conversation, and what was waiting in the box goes, and the email writes
// in that conversation again from another browser, whose link goes to it. Each screen captured in the three sizes, in
// Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { expectRowShows } from './opened-row';
import { shown } from './page-on-view';
import {
  atEachSize,
  chatSpec,
  composerBox,
  type Conversation,
  conversationOf,
  conversationRow,
  conversationWindow,
  customerBrowser,
  emailField,
  messagesBy,
  openChat,
  sendButton,
  startChat,
  teamAt,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

const RUN = Date.now();
const VISITOR = `molesto.${RUN}@cliente.example`;
const CANNOT_WRITE = 'No puedes escribir en este chat.';
const WAITING = '¿Por qué no me contestáis?';
let conversation: Conversation;

const run = chatSpec();

/** The visitor's conversation as the team's API says it, once its block is `wanted`. */
async function blockedIs(context: BrowserContext, wanted: boolean): Promise<Conversation> {
  let row: Conversation | undefined;
  const said = async () => ((row = await conversationOf(context, VISITOR)) && row.blocked === wanted ? 'yes' : 'no');
  await expect.poll(said, { message: wanted ? 'the visitor blocked' : 'the visitor unblocked' }).toBe('yes');
  return row!;
}

/** Picks `option` of the «⋮» of the conversation open in `page`'s window: Ionic presents its menu outside the window. */
async function pick(page: Page, option: 'chat-team-block' | 'chat-team-unblock'): Promise<void> {
  await conversationWindow(page).getByTestId('chat-team-menu').click();
  await page.getByTestId(option).click();
}

test('CHAT-F22: the team blocks the visitor from the conversation’s «⋮» once it says yes', async ({ browser }) => {
  const { page: customer } = run.customer;
  await openChat(customer);
  await startChat(customer, VISITOR, 'Contestadme ya.');

  const { context, page } = await teamAt(browser, '/chat/conversations');
  let found: Conversation | undefined;
  await expect.poll(async () => (found = await conversationOf(context, VISITOR))?.id ?? '', { message: 'the visitor’s conversation' }).not.toBe('');
  conversation = found!;
  await conversationRow(page, conversation.id).locator('th').click();
  const window = conversationWindow(page);
  // Without a card, the email is the conversation's name, its window's title.
  await expect(window.locator('.ep-form-modal__title')).toContainText(VISITOR);
  await expect(window.getByTestId('chat-team-blocked')).toHaveCount(0);

  await pick(page, 'chat-team-block');
  const ask = page.locator('.ep-confirm-dialog').last();
  const yes = ask.getByRole('button', { name: 'Bloquear' });
  await expect(ask).toContainText('¿Bloquear a este visitante?');
  await expect(ask).toContainText('Ni esta conversación ni nadie que dé su correo podrá escribir en el chat.');
  await atEachSize(page, 'block-ask', () => expect(yes).toBeInViewport({ ratio: 1 }));
  await yes.click();

  await expect(window.getByTestId('chat-team-blocked')).toHaveText('Bloqueado');
  conversation = await blockedIs(context, true);
  await atEachSize(page, 'window-blocked', () => expect(window.getByTestId('chat-team-blocked')).toBeVisible());
  await window.getByTestId('chat-window-close').click();
  await expect(window).toBeHidden();
  await expectRowShows(page, 'chat-conversations', conversation.id, 'Bloqueado');
  await atEachSize(page, 'conversations-blocked', () => expect(conversationRow(page, conversation.id)).toBeVisible());
});

test('CHAT-F22: the blocked visitor can write neither in the conversation nor in a new one with their email', async ({ browser }) => {
  const { page: customer } = run.customer;
  const why = shown(customer).getByTestId('chat-blocked');
  // The page reads the conversation again every 10 s.
  await expect(why).toHaveText(CANNOT_WRITE, { timeout: 30_000 });
  await composerBox(customer).fill(WAITING);
  await expect(sendButton(customer)).toHaveJSProperty('disabled', true);
  await composerBox(customer).press('Enter');
  await expect(messagesBy(customer, 'customer')).toHaveCount(1);
  await expect(composerBox(customer)).toHaveValue(WAITING);
  await atEachSize(customer, 'blocked', () => expect(why).toBeVisible());

  const other = await customerBrowser(browser);
  try {
    await openChat(other.page);
    await emailField(other.page).locator('input').fill(VISITOR.toUpperCase());
    await composerBox(other.page).fill('Soy yo otra vez.');
    await sendButton(other.page).click();
    await expect(emailField(other.page)).toContainText(CANNOT_WRITE);
    await expect(composerBox(other.page)).toHaveValue('Soy yo otra vez.');
    await expect(messagesBy(other.page, 'customer')).toHaveCount(0);
    await atEachSize(other.page, 'blocked-start', () => expect(emailField(other.page)).toContainText(CANNOT_WRITE));
  } finally {
    await other.context.close();
  }
});

test('CHAT-F22: unblocked from the same conversation, the visitor writes again, also with their email elsewhere', async ({ browser }) => {
  const { context, page } = await teamAt(browser, `/chat/conversations?conversation=${conversation.id}`);
  const window = conversationWindow(page);
  await expect(window.getByTestId('chat-team-blocked')).toHaveText('Bloqueado');
  await pick(page, 'chat-team-unblock');
  await expect(window.getByTestId('chat-team-blocked')).toHaveCount(0);
  await blockedIs(context, false);

  const { page: customer } = run.customer;
  await expect(shown(customer).getByTestId('chat-blocked')).toHaveCount(0, { timeout: 30_000 });
  await expect(composerBox(customer)).toHaveValue(WAITING);
  await expect(sendButton(customer)).toHaveJSProperty('disabled', false);
  await sendButton(customer).click();
  await expect(messagesBy(customer, 'customer').last()).toContainText(WAITING);
  await expect(messagesBy(window, 'customer').last()).toContainText(WAITING);

  const other = await customerBrowser(browser);
  try {
    await openChat(other.page);
    await emailField(other.page).locator('input').fill(VISITOR.toUpperCase());
    await composerBox(other.page).fill('Ya puedo escribir.');
    await sendButton(other.page).click();
    await expect(shown(other.page).getByTestId('chat-start-emailed')).toBeVisible();
    await expect(messagesBy(window, 'customer').last()).toContainText('Ya puedo escribir.', { timeout: 30_000 });
  } finally {
    await other.context.close();
  }
});
