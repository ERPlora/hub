// flow: CHAT-F06 CHAT-F07 CHAT-F11 CHAT-F12
// The customer's side of the chat page, in a hidden Chrome with no session, against the run's fake mail servers
// (chat-helpers.ts): the first step, its fields refused and the empty conversation; the first message, which lands in
// the chat's account of the inbox marked «Chat» and in the mailbox from the chat's address; past five files the box says
// so; a text with a photo, shown in place, and a PDF, a link with its size, each opened in its own tab; coming back in
// the same browser, the personal link in another, the same email in
// a third and a key that opens nothing; and the device's limit reached with real calls, said above the box with the
// draft kept. Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { ownerAt } from './email-inbox-helpers';
import { shown } from './page-on-view';
import {
  atEachSize,
  BUSINESS,
  CHAT_ACCOUNT,
  chatSpec,
  composerBox,
  customerBrowser,
  draftFiles,
  expectRoomInFrame,
  forgetChatLimits,
  keptKey,
  mailboxEmails,
  messagesBy,
  openChat,
  photo,
  sendButton,
  sendFailed,
  sendText,
  sendThroughTheDoor,
  startChat,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

const LUCIA = { name: 'Lucía Gómez', email: 'lucia@cliente.example' };
const FIRST = 'Hola, ¿tenéis hueco el sábado por la mañana para un tinte?';
const PDF = {
  name: 'presupuesto.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(`%PDF-1.4\n%${'0'.repeat(2048)}\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n`),
};
const run = chatSpec();

const contact = (page: Page, name: string) => shown(page).locator('[data-testid=email-inbox-contact]:visible', { hasText: name }).first();
const row = (page: Page, name: string) => shown(page).locator('.data-table__row:visible, .data-table__card:visible', { hasText: name }).first();

test('CHAT-F06: a customer starts with their name and email, and the first message reaches the inbox and the mailbox', async ({ browser }) => {
  const { page } = run.customer;
  const name = BUSINESS;
  await openChat(page);
  const start = shown(page).getByTestId('chat-start');
  await expect(start).toContainText('Escríbenos');
  await expect(page.getByTestId('chat-door-business-name')).toHaveText(name);
  await expect(page.getByTestId('chat-start-privacy')).toContainText(`Tus datos los usará ${name} para contestarte`);
  await atEachSize(page, 'start', () => expect(start).toBeVisible());

  await page.getByTestId('chat-start-begin').click();
  await expect(start).toContainText('Escribe tu nombre.');
  await page.locator('[data-testid=chat-start-email] input').fill('lucia.cliente.example');
  await page.getByTestId('chat-start-begin').click();
  await expect(start).toContainText('Escribe una dirección de correo válida.');
  await atEachSize(page, 'start-refused', () => expect(start).toContainText('Escribe tu nombre.'));

  const fromLucia = () => mailboxEmails(CHAT_ACCOUNT).filter((email) => email.replyTo.includes(LUCIA.email));
  const before = fromLucia().length;
  await startChat(page, LUCIA.name, LUCIA.email);
  await atEachSize(page, 'empty', () => expect(shown(page).getByTestId('support-chat-empty')).toBeVisible());
  await sendText(page, FIRST);
  expect(await keptKey(page), 'the browser keeps the conversation’s key').not.toBe('');
  await atEachSize(page, 'first-message', () => expect(messagesBy(page, 'customer')).toHaveCount(1));

  const { page: inbox } = await ownerAt(browser);
  await expect(contact(inbox, LUCIA.name)).toBeVisible();
  await expect(contact(inbox, LUCIA.name).getByTestId('email-inbox-chat-mark')).toHaveText('Chat');
  await expect(contact(inbox, LUCIA.name)).toHaveClass(/ei-contact--unread/);
  await expect(row(inbox, LUCIA.name)).toContainText(`Chat con ${name}`);
  await atEachSize(inbox, 'inbox-new', () => expect(contact(inbox, LUCIA.name)).toBeVisible());

  await expect
    .poll(() => fromLucia().length, { message: 'the message left in the mailbox’s inbox, with the customer’s email to answer' })
    .toBe(before + 1);
  const left = fromLucia().at(-1)!;
  expect(left.from).toBe(`${LUCIA.name} <${CHAT_ACCOUNT}>`);
  expect(left.subject).toBe(`Chat con ${name}`);
});

test('CHAT-F07: a text with a photo and a PDF shows the photo in place and the PDF as a link, both open, in the same conversation', async ({ browser }) => {
  const { context, page } = run.customer;
  await openChat(page);
  await expect(messagesBy(page, 'customer')).toHaveCount(1);

  const tooMany = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => photo(page, `color-${n}.png`)));
  await shown(page).getByTestId('support-chat-attach-input').setInputFiles(tooMany);
  await expect(shown(page).getByTestId('support-chat-limit')).toContainText('Un mensaje admite hasta 5 archivos');
  await expect(draftFiles(page)).toHaveCount(5);
  for (let n = 5; n > 0; n--) await draftFiles(page).first().getByTestId('support-chat-draft-remove').click();
  await expect(draftFiles(page)).toHaveCount(0);

  await shown(page).getByTestId('support-chat-attach-input').setInputFiles([await photo(page, 'color.png'), PDF]);
  await composerBox(page).fill('Este es el color que quiero.');
  await expect(draftFiles(page)).toHaveCount(2);
  await atEachSize(page, 'draft-photo', () => expectRoomInFrame(page, [draftFiles(page).first(), shown(page).getByTestId('support-chat-attach'), sendButton(page)]));
  await sendButton(page).click();
  const sent = messagesBy(page, 'customer').last();
  await expect(sent).toContainText('Este es el color que quiero.');
  await expect(sent.getByTestId('support-chat-image')).toBeVisible({ timeout: 30_000 });
  await expect(draftFiles(page)).toHaveCount(0);
  await atEachSize(page, 'photo-sent', () => expectRoomInFrame(page, [sent, sendButton(page)]));

  const tab = context.waitForEvent('page');
  await sent.getByTestId('support-chat-image').click();
  const opened = await tab;
  await expect.poll(() => opened.url(), { message: 'the photo, opened in its tab' }).toMatch(/^blob:/);
  await opened.close();

  const file = sent.getByTestId('support-chat-file');
  await expect(file).toContainText('presupuesto.pdf');
  await expect(file).toContainText(/2,1 kB/);
  const pdfTab = context.waitForEvent('page');
  await file.click();
  const pdf = await pdfTab;
  await expect.poll(() => pdf.url(), { message: 'the PDF, brought from the mailbox and opened in its tab' }).toMatch(/^blob:/);
  await pdf.close();

  const { page: inbox } = await ownerAt(browser);
  await contact(inbox, LUCIA.name).click();
  const conversation = inbox.locator('ion-modal[data-testid=email-inbox-conversation]');
  await expect(conversation.locator('[data-testid=email-inbox-message]')).toHaveCount(2);
  await expect(conversation.locator('[data-testid=email-inbox-message]').last()).toContainText('color.png');
  await expect(conversation.locator('[data-testid=email-inbox-message]').last()).toContainText('presupuesto.pdf');
  await atEachSize(inbox, 'inbox-photo', () => expect(conversation.locator('[data-testid=email-inbox-thread]')).toBeVisible());
});

test('CHAT-F11: the same browser keeps the conversation, the personal link opens it in another, and a dead key says so', async ({ browser }) => {
  const { page } = run.customer;
  await openChat(page);
  await expect(messagesBy(page, 'customer')).toHaveCount(2);
  await expect(messagesBy(page, 'customer').last()).toBeInViewport();
  await atEachSize(page, 'back', () => expect(messagesBy(page, 'customer').last()).toBeVisible());

  const key = await keptKey(page);
  const other = await customerBrowser(browser);
  try {
    await openChat(other.page, `#${key}`);
    await expect(messagesBy(other.page, 'customer')).toHaveCount(2);
    await expect(other.page).toHaveURL(/\/p\/a\/chat$/);
    expect(await keptKey(other.page), 'the link’s browser keeps it from then on').toBe(key);
  } finally {
    await other.context.close();
  }

  forgetChatLimits();
  const third = await customerBrowser(browser);
  try {
    await openChat(third.page);
    await startChat(third.page, LUCIA.name, LUCIA.email);
    await expect(messagesBy(third.page, 'customer')).toHaveCount(0);
    await sendText(third.page, 'Escribo desde el ordenador del trabajo.');
    expect(await keptKey(third.page), 'the same email starts a conversation of its own').not.toBe(key);
    await expect(messagesBy(third.page, 'customer')).toHaveCount(1);
  } finally {
    await third.context.close();
  }

  const lost = await customerBrowser(browser);
  try {
    await openChat(lost.page, '#esta-llave-no-abre-nada');
    const notice = shown(lost.page).getByTestId('chat-start-lost');
    await expect(notice).toHaveText('Este enlace ya no abre ninguna conversación. Puedes empezar otra.');
    await expect(shown(lost.page).getByTestId('chat-start-begin')).toBeVisible();
    await atEachSize(lost.page, 'lost', () => expect(notice).toBeVisible());
  } finally {
    await lost.context.close();
  }
});

test('CHAT-F12: past the device’s limit the next message is refused above the box with what was written, and goes later', async () => {
  const { page } = run.customer;
  forgetChatLimits();
  await openChat(page);
  await expect(messagesBy(page, 'customer')).toHaveCount(2);
  const statuses = await sendThroughTheDoor(page, 'Mensaje seguido', 20);
  expect(statuses, 'the device’s 20 messages in ten minutes, taken').toEqual(Array(20).fill(200));

  await shown(page).getByTestId('support-chat-attach-input').setInputFiles(await photo(page, 'otro-color.png'));
  await composerBox(page).fill('¿Me confirmáis la hora?');
  await sendButton(page).click();
  await expect(sendFailed(page)).toHaveText('Has enviado muchos mensajes seguidos. Espera unos minutos y vuelve a intentarlo.');
  await expect(composerBox(page)).toHaveValue('¿Me confirmáis la hora?');
  await expect(draftFiles(page)).toContainText('otro-color.png');
  await atEachSize(page, 'too-many', () => expectRoomInFrame(page, [sendFailed(page), draftFiles(page), sendButton(page)]));

  // The minutes pass: what the door counted of this device ends.
  forgetChatLimits();
  await sendButton(page).click();
  await expect(messagesBy(page, 'customer').last()).toContainText('¿Me confirmáis la hora?');
  await expect(sendFailed(page)).toHaveCount(0);
  await expect(draftFiles(page)).toHaveCount(0);
});
