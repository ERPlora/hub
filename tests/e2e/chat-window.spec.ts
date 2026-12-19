// flow: CHAT-F20 CHAT-F24
// The chat in a window over the business's published website, in a hidden Chrome (chat-helpers.ts): with the chat's
// button on, the visitor's page asks nothing of the chat until the pointer nears its round button, which loads the chat
// page in the window's frame before it is pressed; pressed, a window opens over the website: one card, the chat page
// with its one header (the name, «Chat» and the close button in a row) on the website's colours, without a header of the
// window's own. The visitor starts a conversation with their email and the team sees it at once in the Hub; closed by
// the card's button or by Escape, the visitor is still on the website with the keyboard on the round button, and opened
// again their conversation is still there. On a phone the window fills the screen. «Chat» in the bar and in the footer
// opens the same window, and closing it leaves the visitor where they were. In the window each answer of the team rings,
// the tap on the website being enough for the browser to let it sound; closed, it rings nothing, then or when it opens
// again. While the chat page loads, or when it does not answer, the window keeps a close button of its own, also on a
// phone. Captured open at the three sizes, in Spanish.
import { expect, type Frame, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { A } from './stack';
import {
  atEachSize,
  BUSINESS,
  composerBox,
  conversationOf,
  conversationRow,
  countNotes,
  customerBrowser,
  forgetChatLimits,
  messagesBy,
  notes,
  sendText,
  teamAnswers,
  teamAt,
  websiteChatSpec,
} from './chat-helpers';
import { forgetWebsiteAnswer } from './website-helpers';

test.describe.configure({ mode: 'serial' });

websiteChatSpec({ open: true, website_button: true });

const PHONE = { width: 390, height: 844 };
/** A desk with a short window: the website of the run's business fits one screen at a desk's usual height. */
const SHORT_DESK = { width: 1440, height: 400 };
const button = (page: Page) => page.locator('button[data-ep-chat]');
const chatWindow = (page: Page) => page.locator('#ws-chat-window');
const frame = (page: Page) => chatWindow(page).locator('iframe');
/** The chat page inside the window's frame. */
const chat = (page: Page) => page.frameLocator('#ws-chat-window iframe').locator('body');
/** The window's frame, to count what its chime rang. */
const chatFrame = (page: Page): Frame => page.frames().find((one) => new URL(one.url()).pathname === '/chat')!;
/** «Chat» in the bar or in the footer. */
const chatLink = (page: Page, part: 'topbar' | 'footer') => page.locator(`[data-ep-section="${part}"] [data-ep-chat-link]`);
/** Long enough for the chat page's next read, every 10 s. */
const NEXT_READ = { timeout: 20_000 };

async function openWindow(page: Page): Promise<void> {
  await button(page).click();
  await expect(chatWindow(page)).toBeVisible();
  await expect(chatWindow(page)).toHaveClass(/\bshow\b/);
}

/** The card's own close button, in the frame, asks the website to close the window. It is closed once its backdrop has
 *  faded away too: until then the backdrop covers the page, and Playwright scrolls the page to reach a link under it. */
async function closeWindow(page: Page): Promise<void> {
  await chat(page).getByTestId('chat-door-close').click();
  await expect(chatWindow(page)).toBeHidden();
  await expect(page.locator('.modal-backdrop')).toHaveCount(0);
}

/** `link` opens the chat page in the window over the website, and closing it leaves the visitor on the website. */
async function opensTheWindow(page: Page, link: Locator): Promise<void> {
  await link.click();
  await expect(chatWindow(page)).toHaveClass(/\bshow\b/);
  await expect(chat(page).getByTestId('chat-door-title')).toHaveText('Chat');
  await closeWindow(page);
  await expect(page).toHaveURL(`${A}/`);
}

test('CHAT-F20: the website’s button opens the chat in a window over it, loaded as the pointer nears it; what the visitor writes reaches the Hub', async ({ browser }) => {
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
    expect(asked.filter((path) => path === '/chat' || path.startsWith('/p/a/')), 'nothing of the chat before the button').toEqual([]);

    await button(page).hover();
    await expect(frame(page), 'the pointer near the button loads the chat').toHaveAttribute('src', '/chat?embed=1');
    await expect(chatWindow(page)).toBeHidden();
    await openWindow(page);
    await expect(frame(page)).toHaveAttribute('title', `Escribir a ${BUSINESS}`);
    await expect(chatWindow(page).locator('.modal-header'), 'the window has no header of its own').toHaveCount(0);
    await expect(chatWindow(page).locator('[data-ep-chat-close]'), 'nor its own close button, once the page shows').toBeHidden();
    const close = chat(page).getByTestId('chat-door-close');
    await expect(close).toHaveAttribute('aria-label', 'Cerrar');
    await expect(close).toHaveText('');
    await expect(chat(page).getByTestId('chat-door-title')).toHaveText('Chat');
    await expect(chat(page).getByTestId('chat-door-back'), 'the window’s close button is the way back').toHaveCount(0);
    await chat(page).getByTestId('chat-start-email').fill(email);
    await sendText(chat(page), text);
    await expect(chat(page).getByTestId('chat-start-email')).toHaveCount(0);

    const team = await teamAt(browser, '/chat/conversations');
    const conversation = (await conversationOf(team.context, email))!;
    expect(conversation, 'the visitor’s conversation reached the Hub').toBeTruthy();
    expect(conversation.unread).toBe(true);
    await expect(conversationRow(team.page, conversation.id).getByTestId('chat-conversations-unread-name')).toHaveText(email);

    await closeWindow(page);
    await expect(page).toHaveURL(`${A}/`);
    await expect(button(page), 'the keyboard back on the round button').toBeFocused();
    await openWindow(page);
    await expect(messagesBy(chat(page), 'customer')).toHaveCount(1);
    await expect(messagesBy(chat(page), 'customer')).toContainText(text);
    await expect(composerBox(chat(page))).toBeVisible();
    await atEachSize(page, 'website-window', () => expect(messagesBy(chat(page), 'customer')).toContainText(text));
    await composerBox(chat(page)).click();
    await page.keyboard.press('Escape');
    await expect(chatWindow(page), 'Escape in the chat closes the window').toBeHidden();
    await expect(button(page)).toBeFocused();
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
    const close = await chat(page).getByTestId('chat-door-close').boundingBox();
    expect(close!.y, 'the close button at the top').toBeLessThan(64);
    await closeWindow(page);
    await expect(button(page)).toBeVisible();
  } finally {
    await visitor.context.close();
  }
});

test('CHAT-F20: on a phone, while the chat page loads or when it does not answer, the window has a close button of its own', async ({ browser }) => {
  forgetWebsiteAnswer('chat');
  const visitor = await customerBrowser(browser, PHONE);
  const ownClose = (page: Page) => chatWindow(page).locator('[data-ep-chat-close]');
  try {
    const { page } = visitor;
    let answer: () => void = () => undefined;
    const answered = new Promise<void>((resolve) => (answer = resolve));
    await page.route(/\/chat\?embed=1$/, async (route) => {
      await answered;
      await route.continue();
    });
    await page.goto(`${A}/`);
    await openWindow(page);
    await expect(ownClose(page), 'the window’s own, while the chat is on its way').toBeVisible();
    await expect(ownClose(page)).toHaveAttribute('aria-label', 'Cerrar');
    await capture(page, 'chat-window-loading-390');
    await ownClose(page).click();
    await expect(chatWindow(page)).toBeHidden();
    answer();

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.route(/\/chat\?embed=1$/, (route) =>
      route.fulfill({ status: 503, contentType: 'text/html', body: '<!doctype html><title>503</title><p>Service Unavailable</p>' }),
    );
    await page.reload();
    await openWindow(page);
    await expect(chat(page)).toContainText('Service Unavailable');
    await expect(ownClose(page), 'the window’s own, when the page does not answer').toBeVisible();
    await capture(page, 'chat-window-503-390');
    await page.keyboard.press('Escape');
    await expect(chatWindow(page), 'Escape closes it too').toBeHidden();

    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await page.reload();
    await openWindow(page);
    await expect(chat(page).getByTestId('chat-door-close')).toBeVisible();
    await expect(ownClose(page), 'once the page shows, one header and one close button').toBeHidden();
    await closeWindow(page);
  } finally {
    await visitor.context.close();
  }
});

test('CHAT-F20: «Chat» in the bar and in the footer opens the same window over the page, and closing it leaves the visitor where they were', async ({ browser }) => {
  forgetWebsiteAnswer('chat');
  const visitor = await customerBrowser(browser, SHORT_DESK);
  try {
    const { page } = visitor;
    await page.goto(`${A}/`);
    await expect(chatLink(page, 'topbar')).toHaveText('Chat');
    await expect(chatLink(page, 'footer')).toHaveText('Chat');
    await expect(chatWindow(page)).toHaveCount(1);

    await opensTheWindow(page, chatLink(page, 'topbar'));
    await chatLink(page, 'footer').scrollIntoViewIfNeeded();
    const scrolled = await page.evaluate(() => window.scrollY);
    expect(scrolled, 'the footer is down the page').toBeGreaterThan(0);
    await opensTheWindow(page, chatLink(page, 'footer'));
    expect(await page.evaluate(() => window.scrollY), 'still where the visitor was').toBe(scrolled);
  } finally {
    await visitor.context.close();
  }
});

test('CHAT-F24: in the window each answer rings, a tap on the website being enough; closed, it rings nothing, then or once open again', async ({ browser }) => {
  const email = `ventana.timbre.${Date.now()}@cliente.example`;
  forgetWebsiteAnswer('chat');
  forgetChatLimits();
  const visitor = await customerBrowser(browser);
  try {
    const { context, page } = visitor;
    await countNotes(context);
    await page.goto(`${A}/`);
    await openWindow(page);
    await chat(page).getByTestId('chat-start-email').fill(email);
    await sendText(chat(page), '¿Hacéis tartas por encargo?');
    const team = await teamAt(browser, '/');
    const { id } = (await conversationOf(team.context, email))!;

    await teamAnswers(team.context, id, 'Sí, con dos días de antelación.');
    await expect(messagesBy(chat(page), 'agent')).toHaveCount(1, NEXT_READ);
    await expect.poll(() => notes(chatFrame(page)), { message: 'the window rang its two notes' }).toBe(2);

    await closeWindow(page);
    await teamAnswers(team.context, id, '¿Para cuántas personas?');
    await expect(messagesBy(chat(page), 'agent')).toHaveCount(2, NEXT_READ);
    await openWindow(page);
    expect(await notes(chatFrame(page)), 'closed, the window rang nothing, then or once open').toBe(2);

    await page.reload();
    await openWindow(page);
    await expect(messagesBy(chat(page), 'agent')).toHaveCount(2);
    await teamAnswers(team.context, id, 'Te mando los sabores por aquí.');
    await expect(messagesBy(chat(page), 'agent')).toHaveCount(3, NEXT_READ);
    await expect.poll(() => notes(chatFrame(page)), { message: 'the tap on the website let the window ring' }).toBe(2);
  } finally {
    await visitor.context.close();
  }
});
