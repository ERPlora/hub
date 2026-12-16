// flow: CHAT-F08 CHAT-F09 CHAT-F10 CHAT-F11
// The answers of a chat conversation, in a hidden Chrome against the run's fake mail servers (chat-helpers.ts), with the
// worker's reading of the mailbox played by the spec: a reply written in the inbox shows in the customer's open page
// within its next reading and leaves as an email in the same thread with «Continue in the chat», whose link opens the
// conversation in another browser; a reply written in a mail program (dropped into «Sent») and the customer's answer
// by email (dropped into the inbox, in the thread, quoting what came before) show in the chat once the mailbox is read.
// Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { shown } from './page-on-view';
import { allDelivered, deliver, ownerAt, rawEmail, readMailboxes, sentEmails } from './email-inbox-helpers';
import {
  atEachSize,
  BUSINESS,
  CHAT_ACCOUNT,
  chatSpec,
  customerBrowser,
  keptKey,
  messageIdOf,
  messagesBy,
  openChat,
  type ReadEmail,
  readEmail,
  sendText,
  startChat,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

const CARMEN = { name: 'Carmen Ruiz', email: 'carmen.chat@cliente.example' };
const SUBJECT = `Re: Chat con ${BUSINESS}`;
const ANSWER = 'Sí, el viernes a las 17:00 tenemos hueco para las mechas.';
const run = chatSpec();
/** The reply the inbox sent to Carmen, as she reads it. */
let replied: ReadEmail;

const contact = (page: Page) => shown(page).locator('[data-testid=email-inbox-contact]:visible', { hasText: CARMEN.name }).first();
/** Who the newest message of the business says wrote it. */
const lastAuthor = (page: Page) => messagesBy(page, 'agent').last().getByTestId('support-chat-author');

test('CHAT-F08: a reply from the inbox shows in the open chat and reaches the customer by email with the chat’s link', async ({ browser }) => {
  const { page } = run.customer;
  await openChat(page);
  await startChat(page, CARMEN.name, CARMEN.email);
  await sendText(page, '¿Hacéis mechas el viernes por la tarde?');
  const key = await keptKey(page);
  const before = sentEmails().length;

  const { page: inbox } = await ownerAt(browser);
  await contact(inbox).click();
  const conversation = shown(inbox).locator('[data-testid=email-inbox-conversation]');
  await conversation.locator('[data-testid=email-inbox-composer-invite]').click();
  await conversation.locator('[data-testid=email-inbox-composer-text] textarea').fill(ANSWER);
  await conversation.locator('[data-testid=email-inbox-composer-send]').click();
  await expect(conversation.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });

  await expect(messagesBy(page, 'agent').last(), 'the page’s next reading brings the reply').toContainText(ANSWER, { timeout: 30_000 });
  await expect(lastAuthor(page)).not.toHaveText('');
  await atEachSize(page, 'reply', () => expect(messagesBy(page, 'agent')).toHaveCount(1));

  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took the reply' }).toBeGreaterThan(before);
  replied = readEmail(sentEmails().at(-1)!);
  expect(replied.to).toContain(CARMEN.email);
  expect(replied.from).toContain(CHAT_ACCOUNT);
  expect(replied.subject).toBe(SUBJECT);
  expect(replied.inReplyTo).toContain(messageIdOf(CARMEN.email, 'inbound').replace(/^<|>$/g, ''));
  expect(replied.text).toContain(ANSWER);
  const link = /Seguir en el chat: (\S+)/.exec(replied.text)?.[1] ?? '';
  expect(link, 'the email’s «Continue in the chat», with the conversation’s key').toMatch(new RegExp(`/p/a/chat#${key}$`));

  const other = await customerBrowser(browser);
  try {
    await other.page.goto(link);
    await expect(messagesBy(other.page, 'agent')).toContainText([ANSWER]);
    await expect(messagesBy(other.page, 'customer')).toHaveCount(1);
    await atEachSize(other.page, 'link', () => expect(messagesBy(other.page, 'agent')).toHaveCount(1));
  } finally {
    await other.context.close();
  }
});

test('CHAT-F09: a reply written in a mail program shows in the chat with the name it was sent with', async () => {
  const { page } = run.customer;
  const elsewhere = 'Y si os va mejor, también tenemos el sábado por la mañana.';
  deliver(CHAT_ACCOUNT, rawEmail({
    from: `Marta · ${BUSINESS} <${CHAT_ACCOUNT}>`,
    to: `${CARMEN.name} <${CARMEN.email}>`,
    subject: SUBJECT,
    messageId: `programa-${Date.now()}@salon.example`,
    inReplyTo: messageIdOf(CARMEN.email, 'inbound').replace(/^<|>$/g, ''),
    text: elsewhere,
  }), 'Sent');
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the reply' }).toBe(true);
  readMailboxes();

  await openChat(page);
  await expect(messagesBy(page, 'agent').last()).toContainText(elsewhere, { timeout: 30_000 });
  await expect(lastAuthor(page)).toHaveText(`Marta · ${BUSINESS}`);
  await atEachSize(page, 'mail-program', () => expect(messagesBy(page, 'agent')).toHaveCount(2));
});

test('CHAT-F10: the customer’s answer by email shows in the chat as theirs, without what it quoted', async ({ browser }) => {
  const { page } = run.customer;
  await openChat(page);
  const own = '¡Perfecto, el viernes a las 17:00 allí estaré!';
  deliver(CHAT_ACCOUNT, rawEmail({
    from: `${CARMEN.name} <${CARMEN.email}>`,
    to: CHAT_ACCOUNT,
    subject: SUBJECT,
    messageId: `respuesta-${Date.now()}@cliente.example`,
    inReplyTo: replied.messageId.replace(/^<|>$/g, ''),
    text: `${own}\n\nEl vie, 4 dic 2026 a las 10:00, ${BUSINESS} <${CHAT_ACCOUNT}> escribió:\n> ${ANSWER}`,
  }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the answer' }).toBe(true);
  readMailboxes();

  const answer = messagesBy(page, 'customer').last();
  await expect(answer, 'the page’s next reading brings it').toContainText(own, { timeout: 30_000 });
  await expect(answer).not.toContainText('escribió');
  await atEachSize(page, 'email-answer', () => expect(messagesBy(page, 'customer')).toHaveCount(2));

  const { page: inbox } = await ownerAt(browser);
  await expect(contact(inbox)).toHaveClass(/ei-contact--unread/);
  await contact(inbox).click();
  const conversation = shown(inbox).locator('[data-testid=email-inbox-conversation]');
  await expect(conversation.locator('[data-testid=email-inbox-message]')).toHaveCount(4);
  await atEachSize(inbox, 'inbox-thread', () => expect(conversation.locator('[data-testid=email-inbox-thread]')).toBeVisible());
});
