// flow: CHAT-F01 CHAT-F04 CHAT-F05 CHAT-F13 CHAT-F18
// The chat's settings and its page, in a hidden Chrome (chat-helpers.ts), with the business's website published: with
// the Chat just turned on, the page is open to customers with its link and QR, and the website's button starts hidden;
// closed and saved, a message the customer was sending turns the page to say the chat is not available, with «Go to the
// website», while the team still answers the conversations it had; open again, the customer writes again; closed, an
// email's link (`/chat/<key>?emails=off`) still stops the emails without showing the conversation; the link
// copied, the QR's sheet printed (the browser's print dialog stood in for) and its PNG downloaded, and the page it leads
// to goes back to the website by its arrow; `/chat/conversations` and `/chat/settings` stay the team's screens while
// `/chat` is the customer's page for anyone, a person of the team too; and the website shows
// its round button while it is «Visible» and the chat open, which opens the chat page in a window, and hides it otherwise. Each
// screen captured in the three sizes, in Spanish.
import { type Browser, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { shown } from './page-on-view';
import { A } from './stack';
import { toastSaying } from './toast-helpers';
import {
  atEachSize,
  BUSINESS,
  CHAT_PAGE,
  chatPage,
  chatSettings,
  composerBox,
  conversationOf,
  conversationWindow,
  customerBrowser,
  emailField,
  emailLink,
  keptKey,
  messagesBy,
  newestAnswerEmail,
  openChat,
  sendButton,
  sendText,
  startChat,
  teamAt,
  websiteChatSpec,
} from './chat-helpers';
import { forgetWebsiteAnswer } from './website-helpers';

test.describe.configure({ mode: 'serial' });

const ROSA = `rosa.${Date.now()}@cliente.example`;
const run = websiteChatSpec();

const pageSwitch = (page: Page) => shown(page).getByTestId('chat-page-toggle');
const pageState = (page: Page) => shown(page).getByTestId('chat-page-status');
const websiteSwitch = (page: Page) => shown(page).getByTestId('chat-website-toggle');
const websiteState = (page: Page) => shown(page).getByTestId('chat-website-state');
/** The chat's round button on the website `page` shows. */
const chatButton = (page: Page) => page.locator('[data-ep-chat]');

async function save(page: Page): Promise<void> {
  await shown(page).getByTestId('chat-settings-save').click();
  await expect(shown(page).getByTestId('chat-settings-saved')).toContainText('Ajustes guardados.');
}

/** The published website as a visitor opens it afresh, with its chat's latest answer; `check` runs on it. */
async function onTheWebsite(browser: Browser, check: (page: Page) => Promise<void>): Promise<void> {
  forgetWebsiteAnswer('chat');
  const visitor = await customerBrowser(browser);
  try {
    await visitor.page.goto(`${A}/`);
    await expect(visitor.page).toHaveURL(`${A}/`);
    await check(visitor.page);
  } finally {
    await visitor.context.close();
  }
}

test('CHAT-F01, F05: the Chat just turned on is open to customers with its link and QR, and the website’s button starts hidden', async ({ browser }) => {
  const { page } = await teamAt(browser, '/chat/settings');
  await expect(pageSwitch(page)).toHaveJSProperty('checked', true);
  await expect(pageState(page)).toHaveText('Abierta');
  await expect(shown(page).getByTestId('chat-page-url')).toHaveText(CHAT_PAGE);
  await expect(shown(page).getByTestId('chat-page-qr')).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(websiteSwitch(page)).toHaveJSProperty('checked', false);
  await expect(websiteState(page)).toHaveText('Oculto');
  await expect(shown(page).getByTestId('chat-settings-save')).toHaveJSProperty('disabled', true);
  await atEachSize(page, 'settings', () => expect(shown(page).getByTestId('chat-page-qr')).toBeVisible());

  const { page: customer } = run.customer;
  await openChat(customer);
  await startChat(customer, ROSA, 'Hola, ¿abrís el lunes?');
  await onTheWebsite(browser, (site) => expect(chatButton(site)).toHaveCount(0));
});

test('CHAT-F01, F13: closed, the customer’s message turns the page to say so and leads to the website; the team still answers', async ({ browser }) => {
  const { page: customer } = run.customer;
  await openChat(customer);
  await expect(messagesBy(customer, 'customer')).toHaveCount(1);

  const { page } = await teamAt(browser, '/chat/settings');
  await pageSwitch(page).click();
  await expect(pageState(page)).toHaveText('Cerrada');
  await save(page);
  await atEachSize(page, 'settings-closed', () => expect(pageState(page)).toHaveText('Cerrada'));

  await composerBox(customer).fill('¿Y el martes?');
  await sendButton(customer).click();
  const closed = chatPage(customer).getByTestId('chat-door-closed');
  await expect(closed).toContainText(`El chat de ${BUSINESS} no está disponible`);
  await expect(chatPage(customer).getByTestId('support-chat-input')).toHaveCount(0);
  await atEachSize(customer, 'closed', () => expect(chatPage(customer).getByTestId('chat-door-to-website')).toBeVisible());
  await chatPage(customer).getByTestId('chat-door-to-website').click();
  await expect(customer).toHaveURL(`${A}/`);
  await expect(chatButton(customer)).toHaveCount(0);

  const { context, page: team } = await teamAt(browser, '/chat/conversations');
  const conversation = (await conversationOf(context, ROSA))!;
  await team.goto(`/chat/conversations?conversation=${conversation.id}`);
  await expect(messagesBy(conversationWindow(team), 'customer')).toHaveCount(1);
  await expect(messagesBy(conversationWindow(team), 'customer')).toContainText('Hola, ¿abrís el lunes?');
  await sendText(conversationWindow(team), 'Sí, de 10 a 20.', 'agent');
  await expect.poll(() => newestAnswerEmail(conversation.id), { message: 'the answer still leaves by email' }).toBe('sent');

  await page.reload();
  await pageSwitch(page).click();
  await expect(pageState(page)).toHaveText('Abierta');
  await save(page);
  await openChat(customer);
  await expect(messagesBy(customer, 'agent').last()).toContainText('Sí, de 10 a 20.');
  await sendText(customer, 'Gracias, paso el lunes.');
});

test('CHAT-F13, F18: closed, an email’s link still stops the emails, without showing the conversation', async ({ browser }) => {
  expect(await keptKey(run.customer.page), 'the customer’s browser keeps the conversation').not.toBe('');
  const key = emailLink(ROSA);
  const { context } = await teamAt(browser, '/');
  await chatSettings(context, { open: false });
  const fromEmail = await customerBrowser(browser);
  try {
    const ask = chatPage(fromEmail.page).getByTestId('chat-emails-ask');
    await openChat(fromEmail.page, `/${key}?emails=off`);
    await expect(chatPage(fromEmail.page).getByTestId('chat-door-closed')).toContainText(`El chat de ${BUSINESS} no está disponible`);
    await expect(ask).toContainText('¿Dejar de recibir correos de esta conversación?');
    await expect(fromEmail.page).toHaveURL(`${CHAT_PAGE}/${key}?emails=off`);
    await expect(fromEmail.page.getByTestId('support-chat')).toHaveCount(0);
    await atEachSize(fromEmail.page, 'closed-emails-ask', () => expect(ask).toBeVisible());

    await ask.getByTestId('chat-emails-ask-submit').click();
    await expect(chatPage(fromEmail.page).getByTestId('chat-emails')).toContainText('No recibes correos de esta conversación.');
    const resume = chatPage(fromEmail.page).getByTestId('chat-emails-resume');
    await atEachSize(fromEmail.page, 'closed-emails-off', () => expect(resume).toBeVisible());
    await expect.poll(async () => (await conversationOf(context, ROSA))?.emails, { message: 'the team sees the emails stopped' }).toBe(false);
  } finally {
    await fromEmail.context.close();
    await chatSettings(context, { open: true });
  }
});

test('CHAT-F04: the link copied, the QR’s sheet printed and its PNG downloaded; the link leads to the chat page', async ({ browser }) => {
  const { context, page } = await teamAt(browser, '/chat/settings');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  await context.addInitScript(() => {
    const counted = window as unknown as { printed: number };
    counted.printed = 0;
    window.print = () => {
      counted.printed += 1;
    };
  });
  await page.reload();
  const url = shown(page).getByTestId('chat-page-url');
  await expect(url).toHaveText(CHAT_PAGE);

  await shown(page).getByTestId('chat-page-copy').click();
  await expect(toastSaying(page, 'Enlace copiado')).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(CHAT_PAGE);

  await shown(page).getByTestId('chat-page-print').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  const sheet = page.locator('body > .ep-print-root [data-testid=chat-qr-sheet-card]');
  await expect(sheet).toContainText('Escanea para escribirnos');
  await expect(sheet).toContainText(BUSINESS);
  await expect(sheet.locator('img[src^="data:image/png;base64,"]')).toHaveCount(1);
  await page.emulateMedia({ media: 'print' });
  await capture(page, 'chat-qr-sheet');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

  const download = page.waitForEvent('download');
  await shown(page).getByTestId('chat-page-download').click();
  expect((await download).suggestedFilename()).toBe('qr-chat.png');

  const scanned = await customerBrowser(browser);
  try {
    await scanned.page.goto(await url.innerText());
    await expect(emailField(scanned.page)).toBeVisible();
    // The business has its website published: the page leads back to it by its arrow alone.
    const back = shown(scanned.page).getByTestId('chat-door-back');
    // Ionic hands the host's aria-label to the link inside it: the name is read by its role.
    await expect(shown(scanned.page).getByRole('link', { name: 'Volver a la web' })).toBeVisible();
    await expect(back).toHaveAttribute('title', 'Volver a la web');
    await expect(back).toHaveText('');
    await atEachSize(scanned.page, 'page-back', () => expect(back).toBeVisible());
    await back.click();
    await expect(scanned.page).toHaveURL(`${A}/`);
    await expect(scanned.page.locator('[data-ep-section="topbar"]'), 'the business’s website').toBeVisible();
  } finally {
    await scanned.context.close();
  }
});

test('CHAT-F04: the page’s address leaves the team’s screens their own, and `/chat` is the customer’s page for anyone', async ({ browser }) => {
  const { page } = await teamAt(browser, '/chat/conversations');
  await expect(shown(page).getByTestId('chat-conversations-search')).toBeVisible();
  await expect(page.getByTestId('chat-door')).toHaveCount(0);
  await page.goto(`${A}/chat/settings`);
  await expect(pageSwitch(page)).toBeVisible();
  await page.goto(CHAT_PAGE);
  await expect(chatPage(page).getByTestId('chat-door-title')).toHaveText('Chat');
  await expect(chatPage(page).getByTestId('chat-start-email')).toBeVisible();
});

test('CHAT-F05: the website shows the round chat button while it is «Visible» and the chat open, and it opens the chat page', async ({ browser }) => {
  const { context, page } = await teamAt(browser, '/chat/settings');
  await websiteSwitch(page).click();
  await expect(websiteState(page)).toHaveText('Visible');
  await save(page);
  await atEachSize(page, 'settings-button-visible', () => expect(websiteState(page)).toHaveText('Visible'));

  await onTheWebsite(browser, async (site) => {
    const button = chatButton(site);
    await expect(button).toHaveAttribute('aria-label', `Escribir a ${BUSINESS}`);
    await expect(button).toHaveAttribute('title', `Escribir a ${BUSINESS}`);
    await expect(button).toHaveText('');
    await atEachSize(site, 'website-button', async () => {
      const box = (await button.boundingBox())!;
      const view = site.viewportSize()!;
      expect(view.width - box.x - box.width, 'at the right').toBeLessThan(40);
      expect(view.height - box.y - box.height, 'at the bottom').toBeLessThan(40);
    });
    await button.click();
    await expect(site.locator('#ws-chat-window iframe')).toHaveAttribute('src', '/chat?embed=1');
    await expect(site.frameLocator('#ws-chat-window iframe').getByTestId('chat-start-email')).toBeVisible();
  });

  await chatSettings(context, { open: false });
  await onTheWebsite(browser, (site) => expect(chatButton(site)).toHaveCount(0));
  await chatSettings(context, { open: true });
  await onTheWebsite(browser, (site) => expect(chatButton(site)).toBeVisible());

  await page.reload();
  await websiteSwitch(page).click();
  await expect(websiteState(page)).toHaveText('Oculto');
  await save(page);
  await onTheWebsite(browser, (site) => expect(chatButton(site)).toHaveCount(0));
});
