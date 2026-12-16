// flow: CHAT-F21
// The chat from the Hub's top bar, in a hidden Chrome (chat-helpers.ts): with Chat on, someone of the team on Home or on
// another screen with a search typed presses the chat's button of the bar (on a phone, the row «Chat» of «⋮») and a
// window over that screen lists the conversations, a visitor's newest one first with its unread mark; it opens with its
// thread, the team answers it and «Back» returns to the list; closed, the screen is as it was, search included. On a
// phone the window fills the screen and stays open once «⋮» has gone. With Chat turned off the button goes. List and
// thread captured at the three sizes, in Spanish.
import { type Browser, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { testid, THREE_SIZES } from './page-on-view';
import { A } from './stack';
import { compactBar, pressBarAction, topbar, topbarMore, topbarMoreMenu } from './topbar';
import {
  chatSpec,
  conversationOf,
  customerBrowser,
  expectWindowFillsThePhone,
  forgetChatLimits,
  messagesBy,
  openChat,
  sendText,
  startChat,
  teamAt,
} from './chat-helpers';

test.describe.configure({ mode: 'serial' });

chatSpec();

const [PHONE, TABLET, DESK] = THREE_SIZES;
const SCREENS = [
  { name: 'home', path: '/', size: DESK, search: '' },
  { name: 'customers', path: '/customer/customers', size: TABLET, search: 'Lucía' },
  { name: 'home', path: '/', size: PHONE, search: '' },
] as const;

/** The topbar's chat window: Ionic presents it outside the page on view. */
const barWindow = (page: Page): Locator => page.locator('ion-modal[data-testid=chat-bar-window]');
const rows = (page: Page): Locator => barWindow(page).locator('[data-testid=chat-bar-conversations-row]');

/** A visitor of the chat page, in a browser of their own, starts a conversation with `text`. */
async function visitorWrites(browser: Browser, email: string, text: string): Promise<void> {
  forgetChatLimits();
  const visitor = await customerBrowser(browser);
  try {
    await openChat(visitor.page);
    await startChat(visitor.page, email, text);
  } finally {
    await visitor.context.close();
  }
}

for (const [n, screen] of SCREENS.entries()) {
  test(`CHAT-F21: on ${screen.name} at ${screen.size.label}, the bar’s chat lists the conversations over the screen and answers one`, async ({ browser }) => {
    const email = `barra.${n}.${Date.now()}@cliente.example`;
    const text = `Hola, ¿cerráis el festivo? (${n})`;
    await visitorWrites(browser, email, text);
    const { context, page } = await teamAt(browser, screen.path, screen.size);
    if (screen.search) {
      await testid(page, 'customer-list-search').locator('input').fill(screen.search);
      await expect(page).toHaveURL(/[?&]search=/);
    }
    const before = page.url();
    const conversation = (await conversationOf(context, email))!;

    await pressBarAction(page, 'chat-bar-button');
    if (await compactBar(page)) await expect(topbarMoreMenu(page)).toHaveCount(0);
    await expect(barWindow(page)).toBeVisible();
    await expect(barWindow(page).locator('.ep-form-modal__title')).toHaveText('Chat');
    await expect(rows(page).first()).toHaveAttribute('data-id', conversation.id);
    await expect(rows(page).first().getByTestId('chat-bar-conversations-unread-name')).toHaveText(email);
    await capture(page, `chat-bar-list-${screen.name}-${screen.size.label}`);
    if (screen.size === PHONE) await expectWindowFillsThePhone(barWindow(page), PHONE);

    await rows(page).first().locator('th').click();
    await expect(messagesBy(barWindow(page), 'customer')).toContainText(text);
    await expect(barWindow(page).getByTestId('chat-team-status')).toBeVisible();
    await sendText(barWindow(page), `Abrimos de 10 a 14 (${n})`, 'agent');
    await capture(page, `chat-bar-thread-${screen.name}-${screen.size.label}`);
    await expect.poll(async () => (await conversationOf(context, email))?.unread).toBe(false);

    await barWindow(page).getByTestId('chat-bar-window-back').click();
    await expect(rows(page).first()).toHaveAttribute('data-id', conversation.id);
    await barWindow(page).getByTestId('chat-bar-window-close').click();
    await expect(barWindow(page)).toBeHidden();
    expect(page.url(), 'the screen as it was').toBe(before);
    if (screen.search) await expect(testid(page, 'customer-list-search').locator('input')).toHaveValue(screen.search);
  });
}

/** `page` loaded again, once the chat's piece of the bar has loaded: what it paints, or not, is on the bar. */
async function reloadWithTheBarPiece(page: Page): Promise<void> {
  const piece = page.waitForResponse((response) => response.url().includes('/apps/chat/frontend/components/ChatBarButton.vue'));
  await page.reload();
  await piece;
  await expect(topbar(page).locator('[data-testid=topbar-apps], [data-testid=topbar-more]').first()).toBeVisible();
}

test('CHAT-F21: with Chat off there is no chat button on the bar, nor in «⋮» on a phone', async ({ browser }) => {
  const { context, page } = await teamAt(browser, '/');
  await reloadWithTheBarPiece(page);
  await expect(topbar(page).getByTestId('chat-bar-button')).toBeVisible();
  const off = await api(context, A, 'POST', '/apps/disable', { app: 'chat' });
  expect(off.status, JSON.stringify(off.data)).toBe(200);
  try {
    await reloadWithTheBarPiece(page);
    await expect(topbar(page).getByTestId('chat-bar-button')).toHaveCount(0);
    await page.setViewportSize({ width: PHONE.width, height: PHONE.height });
    await topbarMore(page).click();
    await expect(topbarMoreMenu(page)).toBeVisible();
    await expect(topbarMoreMenu(page).getByTestId('chat-bar-button')).toHaveCount(0);
  } finally {
    await turnOn(context, A, 'chat');
  }
});
