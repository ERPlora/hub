// flow: CHAT-F20
// The chat in a window over the business's published website, in a hidden Chrome (chat-helpers.ts): with the chat's
// button on, the visitor's page asks nothing of the chat until its round button is tapped; then a window opens over the
// website with the chat page in its frame, the visitor starts a conversation with their email and the team sees it at
// once in the Hub; closed, the visitor is still on the website, and opened again their conversation is still there. On
// a phone the window fills the screen. Captured open at the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import {
  atEachSize,
  BUSINESS,
  CHAT_APPS,
  chatSettings,
  chatSpec,
  composerBox,
  conversationOf,
  conversationRow,
  customerBrowser,
  forgetChatLimits,
  messagesBy,
  sendText,
  teamAt,
} from './chat-helpers';
import { forgetWebsiteAnswer, type Site, siteBackOffline } from './website-helpers';

test.describe.configure({ mode: 'serial' });

let found: Site | undefined;

chatSpec({
  apps: [...CHAT_APPS, 'website'],
  before: async (owner) => {
    const site = await api<Site>(owner, A, 'GET', '/website/site');
    expect(site.status).toBe(200);
    found = site.data;
    const published = await api(owner, A, 'POST', '/website/site/publish');
    expect(published.status, JSON.stringify(published.data)).toBe(200);
    await chatSettings(owner, { open: true, website_button: true });
  },
  after: async (owner) => {
    await chatSettings(owner, { open: true, website_button: false });
    if (found) await siteBackOffline(owner, found);
  },
});

const PHONE = { width: 390, height: 844 };
const button = (page: Page) => page.locator('button[data-ep-chat]');
const chatWindow = (page: Page) => page.locator('#ws-chat-window');
const frame = (page: Page) => chatWindow(page).locator('iframe');
/** The chat page inside the window's frame. */
const chat = (page: Page) => page.frameLocator('#ws-chat-window iframe').locator('body');

async function openWindow(page: Page): Promise<void> {
  await button(page).click();
  await expect(chatWindow(page)).toBeVisible();
  await expect(chatWindow(page)).toHaveClass(/\bshow\b/);
}

async function closeWindow(page: Page): Promise<void> {
  await chatWindow(page).locator('.btn-close').click();
  await expect(chatWindow(page)).toBeHidden();
}

test('CHAT-F20: the website’s button opens the chat in a window over it, loaded only then; what the visitor writes reaches the Hub', async ({ browser }) => {
  const email = `ventana.${Date.now()}@cliente.example`;
  const text = 'Hola, ¿tenéis mesa para cuatro el viernes?';
  forgetWebsiteAnswer('chat');
  forgetChatLimits();
  const visitor = await customerBrowser(browser);
  const asked: string[] = [];
  visitor.page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  try {
    const { page } = visitor;
    await page.goto(`${A}/`);
    await expect(button(page)).toHaveAttribute('aria-label', `Escribir a ${BUSINESS}`);
    await expect(button(page)).toHaveText('');
    await expect(frame(page)).not.toHaveAttribute('src', /./);
    expect(asked.filter((path) => path.startsWith('/p/a/')), 'nothing of the chat before the button').toEqual([]);

    await openWindow(page);
    await expect(frame(page)).toHaveAttribute('src', '/p/a/chat');
    await expect(frame(page)).toHaveAttribute('title', `Escribir a ${BUSINESS}`);
    await expect(chatWindow(page).locator('.btn-close')).toHaveAttribute('aria-label', 'Cerrar');
    await expect(chat(page).getByTestId('chat-door-title')).toHaveText('Chat');
    await chat(page).getByTestId('chat-start-email').locator('input').fill(email);
    await sendText(chat(page), text);
    await expect(chat(page).getByTestId('chat-start-email')).toHaveCount(0);

    const team = await teamAt(browser, '/chat/conversations');
    const conversation = (await conversationOf(team.context, email))!;
    expect(conversation, 'the visitor’s conversation reached the Hub').toBeTruthy();
    expect(conversation.unread).toBe(true);
    await expect(conversationRow(team.page, conversation.id).getByTestId('chat-conversations-unread-name')).toHaveText(email);

    await closeWindow(page);
    await expect(page).toHaveURL(`${A}/`);
    await openWindow(page);
    await expect(messagesBy(chat(page), 'customer')).toHaveCount(1);
    await expect(messagesBy(chat(page), 'customer')).toContainText(text);
    await expect(composerBox(chat(page))).toBeVisible();
    await atEachSize(page, 'website-window', () => expect(messagesBy(chat(page), 'customer')).toContainText(text));
  } finally {
    await visitor.context.close();
  }
});

test('CHAT-F20: on a phone the window fills the screen, with its close button at the top', async ({ browser }) => {
  forgetWebsiteAnswer('chat');
  const visitor = await customerBrowser(browser, PHONE);
  try {
    const { page } = visitor;
    await page.goto(`${A}/`);
    await openWindow(page);
    await expect(chat(page).getByTestId('chat-door-title')).toHaveText('Chat');
    await expect
      .poll(async () => chatWindow(page).locator('.modal-content').boundingBox(), { message: 'the window fills the phone' })
      .toEqual({ x: 0, y: 0, width: PHONE.width, height: PHONE.height });
    const close = await chatWindow(page).locator('.btn-close').boundingBox();
    expect(close!.y, 'the close button at the top').toBeLessThan(64);
    await closeWindow(page);
    await expect(button(page)).toBeVisible();
  } finally {
    await visitor.context.close();
  }
});
