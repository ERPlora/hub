// flow: CHAT-F02 CHAT-F03 CHAT-F08 CHAT-F09 CHAT-F10 CHAT-F18 CHAT-F19
// The team's side of the chat, in a hidden Chrome (chat-helpers.ts), with the customer's page open in a browser of its
// own: the list with the conversation of a customer whose email is that of one card of Customers, named by it and
// marked unread, found by the email; opened in its window (the whole screen on a phone), read for the whole team; the
// team's answer, which reaches the customer's page and leaves by email; closed and reopened, and opened again by the
// customer's next message; three answers in a row and no fourth until the customer writes; and the customer who stops
// the emails from an email's link, which the team sees, and asks for them again. Each screen captured in the three
// sizes, in Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { expectRowShows } from './opened-row';
import { shown, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import {
  atEachSize,
  chatSpec,
  composerBox,
  type Conversation,
  conversationOf,
  conversationRow,
  conversationWindow,
  customerBrowser,
  DESK,
  expectWindowFillsThePhone,
  keptKey,
  messagesBy,
  newestAnswerEmail,
  openChat,
  sendButton,
  sendText,
  startChat,
  teamAt,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

const [PHONE] = THREE_SIZES;
const RUN = Date.now();
const CARMEN = { name: `Carmen Ruiz ${RUN}`, email: `carmen.${RUN}@cliente.example` };
const QUESTION = '¿Tenéis hueco el sábado para un corte?';
let card = '';
let conversation: Conversation;

const run = chatSpec({
  before: async (owner) => {
    const created = await api<{ id: string }>(owner, A, 'POST', '/customer/customers', { name: CARMEN.name, email: CARMEN.email });
    expect(created.status, JSON.stringify(created.data)).toBe(201);
    card = created.data.id;
  },
  after: async (owner) => {
    if (card) await api(owner, A, 'POST', '/customer/customers/delete', { id: card });
  },
});

/** The team on the list of conversations, at a desk, with `conversation` open when given. */
async function team(browser: Parameters<typeof teamAt>[0], open = ''): Promise<{ context: BrowserContext; page: Page }> {
  return teamAt(browser, open ? `/chat/conversations?conversation=${open}` : '/chat/conversations');
}

/** The note above the team's box: how many answers are left, or that none is. */
const repliesNote = (page: Page) => conversationWindow(page).locator('[data-testid=chat-team-replies-left], [data-testid=chat-team-no-replies-left]');

/** The newest conversation of Carmen as the team's API says it, once `ready` holds. */
async function carmenOnceIt(context: BrowserContext, ready: (row: Conversation) => boolean, message: string): Promise<Conversation> {
  let row: Conversation | undefined;
  await expect.poll(async () => ((row = await conversationOf(context, CARMEN.email)) && ready(row) ? 'yes' : 'no'), { message }).toBe('yes');
  return row!;
}

test('CHAT-F02, F03: the conversation is in the list by the card’s name and unread, found by the email, and opening it reads it', async ({ browser }) => {
  const { page: customer } = run.customer;
  await openChat(customer);
  await startChat(customer, CARMEN.email, QUESTION);

  const { context, page } = await team(browser);
  conversation = await carmenOnceIt(context, (row) => row.unread, 'Carmen’s conversation, unread');
  const row = conversationRow(page, conversation.id);
  await expect(row.getByTestId('chat-conversations-unread-name')).toHaveText(CARMEN.name);
  await expectRowShows(page, 'chat-conversations', conversation.id, QUESTION);
  await expectRowShows(page, 'chat-conversations', conversation.id, 'Abierta');
  await atEachSize(page, 'conversations', () => expect(row).toBeVisible());

  const search = shown(page).locator('[data-testid=chat-conversations-search] input');
  await search.fill(CARMEN.email);
  await expect(row).toBeVisible();
  await search.fill('nadie-escribe-asi@cliente.example');
  await expect(shown(page).getByTestId('chat-conversations-empty')).toHaveText('Ninguna conversación coincide.');
  await search.fill('');

  await row.locator('th').click();
  const window = conversationWindow(page);
  await expect(page).toHaveURL(new RegExp(`conversation=${conversation.id}`));
  await expect(window.locator('.ep-form-modal__title')).toContainText(CARMEN.name);
  await expect(window.getByTestId('chat-team-email')).toHaveText(CARMEN.email);
  await expect(window.getByTestId('chat-team-card')).toHaveAttribute('href', `/customer/customers/${card}`);
  await expect(messagesBy(window, 'customer')).toHaveCount(1);
  await expect(messagesBy(window, 'customer')).toContainText(QUESTION);
  await expect(repliesNote(page)).toHaveText('El equipo puede mandar 3 mensajes más hasta que el cliente conteste.');
  await carmenOnceIt(context, (read) => !read.unread, 'read for the whole team once opened');
  await atEachSize(page, 'window', () => expect(messagesBy(window, 'customer')).toHaveCount(1));
  await page.setViewportSize(PHONE);
  await expectWindowFillsThePhone(window, PHONE);
  await page.setViewportSize(DESK);

  await window.getByTestId('chat-window-close').click();
  await expect(window).toBeHidden();
  await expect(row.getByTestId('chat-conversations-unread-name')).toHaveCount(0);
});

test('CHAT-F08, F10, F09: the answer reaches the customer’s page and leaves by email; closed, the customer’s next message opens it', async ({ browser }) => {
  const { context, page } = await team(browser, conversation.id);
  const window = conversationWindow(page);
  await sendText(window, 'Sí, a las 10 tenemos hueco.', 'agent');
  await expect.poll(() => newestAnswerEmail(conversation.id), { message: 'the answer’s email left' }).toBe('sent');

  const { page: customer } = run.customer;
  const answer = messagesBy(customer, 'agent').last();
  await expect(answer).toContainText('Sí, a las 10 tenemos hueco.', { timeout: 30_000 });
  await atEachSize(customer, 'answered', () => expect(answer).toBeVisible());

  await window.getByTestId('chat-team-status-closed').click();
  await carmenOnceIt(context, (row) => row.status === 'closed', 'closed');
  await window.getByTestId('chat-window-close').click();
  await expectRowShows(page, 'chat-conversations', conversation.id, 'Cerrada');

  await sendText(customer, 'Perfecto, allí estaré.');
  await carmenOnceIt(context, (row) => row.status === 'open' && row.unread, 'open again and unread after the customer wrote');
  await expectRowShows(page, 'chat-conversations', conversation.id, 'Abierta');
});

test('CHAT-F19: three answers in a row and no fourth until the customer writes again, which lets the waiting one go', async ({ browser }) => {
  const { page } = await team(browser, conversation.id);
  const window = conversationWindow(page);
  await expect(repliesNote(page)).toHaveText('El equipo puede mandar 3 mensajes más hasta que el cliente conteste.');
  await sendText(window, 'Te paso los precios del corte.', 'agent');
  await expect(repliesNote(page)).toHaveText('El equipo puede mandar 2 mensajes más hasta que el cliente conteste.');
  await afterADoubleTap(page);
  await sendText(window, 'Corte: 18 €. Corte y peinado: 25 €.', 'agent');
  await expect(repliesNote(page)).toHaveText('El equipo puede mandar 1 mensaje más hasta que el cliente conteste.');
  await afterADoubleTap(page);
  await sendText(window, 'Si quieres, te reservo ya.', 'agent');
  await expect(repliesNote(page)).toHaveText(
    'El equipo ha mandado 3 mensajes seguidos. Podrás escribir de nuevo cuando el cliente conteste.',
  );
  await composerBox(window).fill('¿Te viene bien a las 10?');
  await expect(sendButton(window)).toHaveJSProperty('disabled', true);
  await composerBox(window).press('Enter');
  await expect(messagesBy(window, 'agent')).toHaveCount(4);
  await expect(composerBox(window)).toHaveValue('¿Te viene bien a las 10?');
  await atEachSize(page, 'no-replies-left', () => expect(sendButton(window)).toHaveJSProperty('disabled', true));

  await sendText(run.customer.page, 'Sí, resérvame.');
  await expect(repliesNote(page)).toHaveText('El equipo puede mandar 3 mensajes más hasta que el cliente conteste.', { timeout: 30_000 });
  await expect(sendButton(window)).toHaveJSProperty('disabled', false);
  await sendButton(window).click();
  await expect(messagesBy(window, 'agent').last()).toContainText('¿Te viene bien a las 10?');
  await expect(repliesNote(page)).toHaveText('El equipo puede mandar 2 mensajes más hasta que el cliente conteste.');
});

test('CHAT-F18: the email’s link asks before stopping the emails, the team sees it, and asking for them again brings the next one', async ({ browser }) => {
  const key = await keptKey(run.customer.page);
  const fromEmail = await customerBrowser(browser);
  try {
    const ask = fromEmail.page.locator('ion-modal').filter({ hasText: '¿Dejar de recibir correos de esta conversación?' });
    const emails = shown(fromEmail.page).getByTestId('chat-emails');
    await openChat(fromEmail.page, `#${key}&emails=off`);
    await expect(ask).toBeVisible();
    await expect(messagesBy(fromEmail.page, 'customer').first()).toContainText(QUESTION);
    await atEachSize(fromEmail.page, 'emails-ask', () => expect(ask).toBeVisible());
    await ask.getByTestId('chat-emails-ask-cancel').click();
    await expect(ask).toBeHidden();
    await expect(emails).toHaveText('Te mandamos cada respuesta a tu correo.');

    // Only the hash would change: away first, so the link loads the page again.
    await fromEmail.page.goto('about:blank');
    await openChat(fromEmail.page, `#${key}&emails=off`);
    await ask.getByTestId('chat-emails-ask-submit').click();
    await expect(emails).toContainText('No recibes correos de esta conversación.');
    await expect(fromEmail.page.getByTestId('chat-emails-resume')).toBeVisible();
    await atEachSize(fromEmail.page, 'emails-off', () => expect(fromEmail.page.getByTestId('chat-emails-resume')).toBeVisible());

    const { page } = await team(browser, conversation.id);
    const window = conversationWindow(page);
    await expect(window.getByTestId('chat-team-no-emails')).toHaveText('No recibe correos de esta conversación');
    await atEachSize(page, 'window-no-emails', () => expect(window.getByTestId('chat-team-no-emails')).toBeVisible());
    await sendText(window, 'Te espero el sábado.', 'agent');
    await expect(messagesBy(fromEmail.page, 'agent').last()).toContainText('Te espero el sábado.', { timeout: 30_000 });
    expect(newestAnswerEmail(conversation.id), 'no email while the customer does not want them').toBe('');

    await fromEmail.page.getByTestId('chat-emails-resume').click();
    await expect(emails).toHaveText('Te mandamos cada respuesta a tu correo.');
    await expect(window.getByTestId('chat-team-no-emails')).toHaveCount(0);
    await sendText(window, 'Recuerda traer la foto del color.', 'agent');
    await expect.poll(() => newestAnswerEmail(conversation.id), { message: 'the next answer’s email left' }).toBe('sent');
  } finally {
    await fromEmail.context.close();
  }
});
