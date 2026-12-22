// flow: CHAT-F06 CHAT-F07 CHAT-F11 CHAT-F12
// The customer's side of the chat page, in a hidden Chrome with no session (chat-helpers.ts): the empty conversation
// with the email above the box and who uses the data under it, an email missing or not an address said under its
// field, and the first message, which reaches the team's list as a new open conversation with something unread; past
// five files the box says so; a text with a photo, shown in place, and a PDF, a link with its size, each opened in its
// own tab; coming back in the same browser, which keeps a key of its own, never the email's; the email's link
// (`/chat/<key>`) opened in another, which writes, while the first browser, open all along, loses the conversation
// within seconds without seeing that message and says the link is in the email, until it opens the link too; a link
// that opens nothing, and the same email in a third, whose message goes in the conversation without showing anything
// of it while its link goes to that email, which then opens it all; and the device's limit reached with real calls,
// said above the box with the draft kept. On an Android phone, without a website, the box to write in stays in sight
// above the keyboard (Chrome leaves the page what is above it) and the page stays at its top once sent. Each screen
// captured in the three sizes, in Spanish.
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import {
  androidPhone,
  atEachSize,
  boxAboveTheKeyboard,
  BUSINESS,
  cardFills,
  CHAT_PAGE,
  chatPage,
  chatSpec,
  composerBox,
  contrastOnScreen,
  conversationOf,
  customerBrowser,
  customerMessageEmail,
  DESK,
  draftFiles,
  emailField,
  emailLink,
  expectRoomInFrame,
  forgetChatLimits,
  inSightUncovered,
  keptKey,
  messagesBy,
  openChat,
  photo,
  sendButton,
  sendFailed,
  sendText,
  sendThroughTheDoor,
  sentOnThePhone,
  startChat,
  teamAt,
  withRecaptcha,
  writeWithEmail,
} from './chat-helpers';
import { THREE_SIZES } from './page-on-view';

test.describe.configure({ mode: 'serial' });

const LUCIA = `lucia.${Date.now()}@cliente.example`;
const FIRST = 'Hola, ¿tenéis hueco el sábado por la mañana para un tinte?';
const PDF = {
  name: 'presupuesto.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(`%PDF-1.4\n%${'0'.repeat(2048)}\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n`),
};
const run = chatSpec();

test('CHAT-F06: a customer writes with their email, unconfirmed, and the message reaches the team at once', async ({ browser }) => {
  const { page } = run.customer;
  await openChat(page);
  await expect(page.getByTestId('chat-door-business-name')).toHaveText(BUSINESS);
  await expect(chatPage(page).getByTestId('support-chat-empty')).toContainText('¿En qué podemos ayudarte?');
  await expect(emailField(page)).toBeVisible();
  await expect(chatPage(page).getByTestId('chat-privacy')).toContainText(`Tus datos los usará ${BUSINESS} para contestarte`);
  await expect(chatPage(page).getByTestId('chat-privacy').getByRole('link', { name: 'política de privacidad' })).toBeVisible();
  await atEachSize(page, 'start', () => expect(emailField(page)).toBeVisible());
  // Without a website, Bootstrap's own colours: the send button's icon reads on its blue.
  await composerBox(page).fill('¿Abrís mañana?');
  expect(await contrastOnScreen(sendButton(page)), 'the send button’s icon on its colour').toBeGreaterThanOrEqual(4.5);
  await composerBox(page).fill('');

  await composerBox(page).fill(FIRST);
  await sendButton(page).click();
  await expect(chatPage(page).getByTestId('chat-start')).toContainText('Escribe tu correo.');
  await expect(composerBox(page)).toHaveValue(FIRST);
  await emailField(page).fill('lucia.cliente.example');
  await sendButton(page).click();
  await expect(chatPage(page).getByTestId('chat-start')).toContainText('Escribe una dirección de correo válida.');
  // Without the domain's dot the browser takes it and the server refuses it: the same words.
  await emailField(page).fill('lucia@gmail');
  await expect(chatPage(page).getByTestId('chat-start')).not.toContainText('Escribe una dirección de correo válida.');
  await sendButton(page).click();
  await expect(chatPage(page).getByTestId('chat-start')).toContainText('Escribe una dirección de correo válida.');
  await expect(composerBox(page)).toHaveValue(FIRST);
  await expect(messagesBy(page, 'customer')).toHaveCount(0);
  await atEachSize(page, 'start-refused', () => expect(chatPage(page).getByTestId('chat-start')).toContainText('Escribe una dirección de correo válida.'));

  await startChat(page, LUCIA, FIRST);
  expect(await keptKey(page), 'the browser keeps the conversation’s key').not.toBe('');
  await expect(chatPage(page).getByTestId('chat-privacy')).toHaveCount(0);
  await expect(chatPage(page).getByTestId('chat-emails'), 'the provisional key says nothing of the emails').toHaveCount(0);
  await atEachSize(page, 'first-message', () => expect(messagesBy(page, 'customer')).toHaveCount(1));

  const { context } = await teamAt(browser, '/');
  const started = await conversationOf(context, LUCIA);
  expect(started, 'a new conversation in the team’s list').toMatchObject({ email: LUCIA, display_name: LUCIA, status: 'open', unread: true });
});

test('CHAT-F06: on an Android phone, without a website, the box to write in stays in sight above the keyboard, and once sent', async ({ browser }) => {
  forgetChatLimits();
  const { context, page } = await androidPhone(browser);
  try {
    await openChat(page);
    await expect(page.locator('[data-ep-section=topbar]')).toHaveCount(0);
    await boxAboveTheKeyboard(page, page);
    await capture(page, 'chat-phone-keyboard');
    await sentOnThePhone(page, page, { email: `movil.${Date.now()}@cliente.example`, text: '¿A qué hora abrís mañana?' });
    await expect(page.getByTestId('chat-door-title')).toBeInViewport({ ratio: 1 });
    await capture(page, 'chat-phone-sent');
  } finally {
    await context.close();
  }
});

test('CHAT-F06: with reCAPTCHA on, without a website, the card still fills the page and Google’s words stand under the box', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'es-ES', viewport: DESK });
  try {
    await withRecaptcha(context);
    const page = await context.newPage();
    await openChat(page);
    await expect(chatPage(page).getByTestId('chat-recaptcha')).toBeVisible();
    await expect(page.locator('.grecaptcha-badge')).toHaveCount(1);
    await expect(page.locator('.grecaptcha-badge')).toBeHidden();
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      // From the tablet up the page keeps 1.5rem around the card.
      await cardFills(chatPage(page).getByTestId('chat-door'), size.height, `with Google’s badge, ${size.label}`, size.width >= 768 ? 49 : 1);
      await inSightUncovered(composerBox(page), `with Google’s badge, ${size.label}`);
      await capture(page, `chat-recaptcha-${size.label}`);
    }
  } finally {
    await context.close();
  }
});

test('CHAT-F07: a text with a photo and a PDF shows the photo in place and the PDF as a link, both open', async ({ browser }) => {
  const { context, page } = run.customer;
  await openChat(page);
  await expect(messagesBy(page, 'customer')).toHaveCount(1);

  const tooMany = await Promise.all([1, 2, 3, 4, 5, 6].map((n) => photo(page, `color-${n}.png`)));
  await chatPage(page).getByTestId('support-chat-attach-input').setInputFiles(tooMany);
  await expect(chatPage(page).getByTestId('support-chat-limit')).toContainText('Un mensaje admite hasta 5 archivos');
  await expect(draftFiles(page)).toHaveCount(5);
  for (let n = 5; n > 0; n--) await draftFiles(page).first().getByTestId('support-chat-draft-remove').click();
  await expect(draftFiles(page)).toHaveCount(0);

  await chatPage(page).getByTestId('support-chat-attach-input').setInputFiles([await photo(page, 'color.png'), PDF]);
  await composerBox(page).fill('Este es el color que quiero.');
  await expect(draftFiles(page)).toHaveCount(2);
  await atEachSize(page, 'draft-photo', () => expectRoomInFrame(page, [draftFiles(page).first(), chatPage(page).getByTestId('support-chat-attach'), sendButton(page)]));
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
  await expect.poll(() => pdf.url(), { message: 'the PDF, opened in its tab' }).toMatch(/^blob:/);
  await pdf.close();

  const { context: team } = await teamAt(browser, '/');
  const conversation = await conversationOf(team, LUCIA);
  expect(conversation?.unread, 'the conversation has something unread for the team').toBe(true);
});

test('CHAT-F11: the same browser keeps the conversation until the email’s link opens it in another, and a dead link says so', async ({ browser }) => {
  const ELSEWHERE = 'Escribo desde el ordenador del trabajo.';
  const FROM_THE_LINK = 'Os escribo desde el enlace del correo.';
  const { page } = run.customer;
  await openChat(page);
  await expect(messagesBy(page, 'customer')).toHaveCount(2);
  await expect(messagesBy(page, 'customer').last()).toBeInViewport();
  await atEachSize(page, 'back', () => expect(messagesBy(page, 'customer').last()).toBeVisible());

  const key = emailLink(LUCIA);
  expect(await keptKey(page), 'the browser that started it keeps a key of its own, never the email’s').not.toBe(key);
  const other = await customerBrowser(browser);
  try {
    await openChat(other.page, `/${key}`);
    await expect(messagesBy(other.page, 'customer')).toHaveCount(2);
    await expect(other.page, 'the link’s address stays as it is').toHaveURL(`${CHAT_PAGE}/${key}`);
    expect(await keptKey(other.page), 'the link’s browser keeps it from then on').toBe(key);
    await sendText(other.page, FROM_THE_LINK);
    await other.page.reload();
    await expect(messagesBy(other.page, 'customer')).toHaveCount(3);
  } finally {
    await other.context.close();
  }

  // The first browser, open all along, reads again within seconds: its key no longer opens the conversation.
  const inYourEmail = chatPage(page).getByTestId('chat-start-lost');
  await expect(inYourEmail).toHaveText('El enlace para seguir esta conversación está en tu correo.', { timeout: 20_000 });
  await expect(messagesBy(page, 'customer')).toHaveCount(0);
  await expect(chatPage(page).getByText(FROM_THE_LINK)).toHaveCount(0);
  await expect(emailField(page)).toBeVisible();
  expect(await keptKey(page), 'the browser forgets its key').toBe('');
  await atEachSize(page, 'in-your-email', () => expect(inYourEmail).toBeVisible());
  await openChat(page, `/${key}`);
  await expect(messagesBy(page, 'customer')).toHaveCount(3);
  expect(await keptKey(page), 'opening the link, it keeps the link’s key').toBe(key);
  await expect(chatPage(page).getByTestId('chat-emails'), 'the email’s link says where the answers go').toHaveText('Te mandamos cada respuesta a tu correo.');

  const lost = await customerBrowser(browser);
  try {
    await openChat(lost.page, `/${'A'.repeat(43)}`);
    const notice = chatPage(lost.page).getByTestId('chat-start-lost');
    await expect(notice).toHaveText('Este enlace ya no abre ninguna conversación. Puedes empezar otra.');
    await expect(emailField(lost.page)).toBeVisible();
    await atEachSize(lost.page, 'lost', () => expect(notice).toBeVisible());
  } finally {
    await lost.context.close();
  }

  forgetChatLimits();
  const third = await customerBrowser(browser);
  try {
    await openChat(third.page);
    await writeWithEmail(third.page, LUCIA.toUpperCase(), ELSEWHERE);
    const emailed = chatPage(third.page).getByTestId('chat-start-emailed');
    await expect(emailed).toHaveText(`Mensaje enviado. Te hemos enviado a ${LUCIA.toUpperCase()} el enlace para seguir esta conversación.`);
    await expect(composerBox(third.page)).toHaveValue('');
    await expect(messagesBy(third.page, 'customer')).toHaveCount(0);
    expect(await keptKey(third.page), 'the same email gets no key').toBe('');
    await atEachSize(third.page, 'emailed', () => expect(emailed).toBeVisible());
    await expect.poll(() => customerMessageEmail(ELSEWHERE), { message: 'the link goes to the email' }).toBe('sent');
  } finally {
    await third.context.close();
  }

  const owner = await customerBrowser(browser);
  try {
    await openChat(owner.page, `/${key}`);
    await expect(messagesBy(owner.page, 'customer')).toHaveCount(4);
    await expect(messagesBy(owner.page, 'customer').last()).toContainText(ELSEWHERE);
  } finally {
    await owner.context.close();
  }
});

test('CHAT-F12: past the device’s limit the next message is refused above the box with what was written, and goes later', async () => {
  const { page } = run.customer;
  forgetChatLimits();
  await openChat(page);
  await expect(messagesBy(page, 'customer')).toHaveCount(4);
  const statuses = await sendThroughTheDoor(page, 'Mensaje seguido', 20);
  expect(statuses, 'the device’s 20 messages in ten minutes, taken').toEqual(Array(20).fill(200));

  await chatPage(page).getByTestId('support-chat-attach-input').setInputFiles(await photo(page, 'otro-color.png'));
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
