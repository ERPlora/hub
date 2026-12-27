// flow: CHAT-F06 CHAT-F07 CHAT-F20
// The customer's chat on an iPhone, in Safari, where the keyboard covers the page instead of shrinking it and Safari
// moves the page down to show the box, then leaves it there:
//   - under the website's bar, once the keyboard closes the page is back at its top, with the bar, the conversation and
//     the box in sight: after sending, after closing it without sending (what was written stays) and each time after;
//   - a customer who had gone up to read earlier messages is still on them when the keyboard closes;
//   - without a website, and in the website's own window, the conversation and the box are in sight as well;
//   - the window closed, the website under it is where the customer had it.
// The keyboard is the stand-in of ios-keyboard.ts, as tall as measured on an iPhone 13 mini. The Android phone's own
// tests are in chat-look.spec.ts and chat-customer.spec.ts.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { composerBox, emailField, forgetChatLimits, inSightUncovered, messagesBy, openChat, sendButton, teamAt, websiteChatSpec } from './chat-helpers';
import { api } from './hub-api';
import { IPHONE, keyboardDown, keyboardUp, withIphoneKeyboard } from './ios-keyboard';
import { A } from './stack';
import { settled } from './still';
import { baseline, forgetWebsiteAnswer, publishSite } from './website-helpers';

const SCREEN = { width: 375, height: 629 };
const KEYBOARD = 385;
/** How far down Safari moves the page to show the box. */
const MOVED = 405;
/** How far down the website the customer is when they open its chat window. */
const READING = 120;

test.describe.configure({ mode: 'serial' });

websiteChatSpec({ open: true, website_button: true });

const topbar = (page: Page) => page.locator('header[data-ep-section=topbar]');
const scrolled = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

async function iphone(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  forgetWebsiteAnswer('chat');
  forgetChatLimits();
  const context = await browser.newContext({ viewport: SCREEN, hasTouch: true, isMobile: true, userAgent: IPHONE, locale: 'es-ES' });
  await withIphoneKeyboard(context);
  return { context, page: await context.newPage() };
}

/** A finger on `box`: the keyboard comes up and Safari moves the page down, as far as it goes. */
async function tapped(page: Page, box: Locator): Promise<void> {
  await box.tap();
  await expect(box).toBeFocused();
  await keyboardUp(page, KEYBOARD);
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), MOVED);
}

async function conversationInSight(scope: Page | Locator, page: Page, where: string): Promise<void> {
  await expect.poll(() => scrolled(page), { message: `the page at its top, ${where}` }).toBe(0);
  await expect(messagesBy(scope, 'customer').last(), `the last message, ${where}`).toBeInViewport({ ratio: 1 });
  await inSightUncovered(composerBox(scope), where);
}

/** The first message of a conversation, sent with the keyboard up, which then closes. */
async function firstSent(scope: Page | Locator, page: Page, name: string): Promise<void> {
  const email = 'goto' in scope ? emailField(scope) : scope.getByTestId('chat-start-email');
  await email.fill(`iphone.${name}.${Date.now()}@cliente.example`);
  await tapped(page, composerBox(scope));
  await composerBox(scope).fill('¿Abrís el domingo?');
  await sendButton(scope).tap();
  await expect(messagesBy(scope, 'customer')).toHaveCount(1);
  await keyboardDown(page);
}

test('CHAT-F06 CHAT-F07: on an iPhone, once the keyboard closes the page is back at its top with the conversation in sight', async ({ browser }) => {
  const owner = await teamAt(browser, '/');
  await publishSite(owner.context, baseline('classic'));
  const { context, page } = await iphone(browser);
  try {
    await openChat(page);
    await firstSent(page, page, 'web');
    await conversationInSight(page, page, 'after sending');
    await expect(topbar(page)).toBeInViewport({ ratio: 1 });
    await capture(page, 'chat-iphone-keyboard-sent');

    for (const time of ['closed without sending', 'closed once more']) {
      await tapped(page, composerBox(page));
      expect(await scrolled(page), 'Safari has moved the page down').toBeGreaterThan(200);
      await expect(messagesBy(page, 'customer').last(), 'the conversation past the top of the screen').not.toBeInViewport();
      await composerBox(page).fill('A medio escribir');
      await composerBox(page).blur();
      await keyboardDown(page);
      await conversationInSight(page, page, time);
      await expect(topbar(page)).toBeInViewport({ ratio: 1 });
      await expect(composerBox(page)).toHaveValue('A medio escribir');
    }
  } finally {
    await context.close();
  }
});

test('CHAT-F06: on an iPhone, a customer reading earlier messages is still on them when the keyboard closes', async ({ browser }) => {
  const { context, page } = await iphone(browser);
  try {
    await openChat(page);
    await firstSent(page, page, 'lectura');
    await composerBox(page).fill(Array.from({ length: 60 }, (_, line) => `Línea ${line + 1}`).join('\n'));
    await sendButton(page).tap();
    await expect(messagesBy(page, 'customer')).toHaveCount(2);
    const thread = page.getByTestId('support-chat');
    const place = () => thread.evaluate((el) => Math.round(el.scrollTop));
    await expect.poll(place, { message: 'the thread at its end' }).toBeGreaterThan(300);
    await thread.evaluate((el) => el.scrollTo({ top: 200, behavior: 'instant' }));
    await expect.poll(place).toBe(200);

    await tapped(page, composerBox(page));
    expect(await scrolled(page), 'Safari has moved the page down').toBeGreaterThan(200);
    await composerBox(page).blur();
    await keyboardDown(page);
    await expect.poll(() => scrolled(page), { message: 'the page at its top' }).toBe(0);
    expect(await place(), 'the thread where the customer was reading').toBe(200);
  } finally {
    await context.close();
  }
});

test('CHAT-F20: on an iPhone, in the website’s window, the conversation and the box are in sight once the keyboard closes, and the website stays where it was', async ({ browser }) => {
  const owner = await teamAt(browser, '/');
  await publishSite(owner.context, baseline('classic'));
  const { context, page } = await iphone(browser);
  try {
    await page.goto(`${A}/`);
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), READING);
    await page.locator('button[data-ep-chat]').tap();
    await expect(page.locator('#ws-chat-window')).toHaveClass(/\bshow\b/);
    const chat = page.frameLocator('#ws-chat-window iframe').locator('body');
    await expect(chat.getByTestId('chat-door-title')).toHaveText('Chat');
    // Once open the window gives its frame the focus, which would take the cursor from a box tapped sooner.
    await settled(page);
    await expect(page.locator('#ws-chat-window iframe')).toBeFocused();
    await firstSent(chat, page, 'ventana');
    await expect(messagesBy(chat, 'customer').last()).toBeInViewport({ ratio: 1 });
    await inSightUncovered(composerBox(chat), 'in the window, after sending');
    await expect(chat.getByTestId('chat-door-close')).toBeInViewport({ ratio: 1 });
    await capture(page, 'chat-iphone-keyboard-window-sent');

    expect(await scrolled(page), 'Safari has moved the website under the window').toBeGreaterThan(READING);
    await chat.getByTestId('chat-door-close').tap();
    await expect(page.locator('#ws-chat-window')).toBeHidden();
    await expect.poll(() => scrolled(page), { message: 'the website where the customer had it' }).toBe(READING);
  } finally {
    await context.close();
  }
});

test('CHAT-F06: on an iPhone, without a website, the conversation and the box are in sight once the keyboard closes', async ({ browser }) => {
  const owner = await teamAt(browser, '/');
  const offline = await api(owner.context, A, 'POST', '/website/site/unpublish');
  expect(offline.status, JSON.stringify(offline.data)).toBe(200);
  const { context, page } = await iphone(browser);
  try {
    await openChat(page);
    await expect(topbar(page)).toHaveCount(0);
    await firstSent(page, page, 'sin.web');
    await conversationInSight(page, page, 'without a website');
    await expect(page.getByTestId('chat-door-title')).toBeInViewport({ ratio: 1 });
    await capture(page, 'chat-iphone-keyboard-alone-sent');
  } finally {
    await context.close();
  }
});
