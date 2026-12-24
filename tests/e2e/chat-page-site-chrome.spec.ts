// flow: CHAT-F06 CHAT-F07 CHAT-F20
// The chat page under the business's published website, and the website's chat window, around the website's own bar,
// footer and round button, as a visitor without a session sees them in Spanish, with the website's chat button on:
//   - on a phone, the website's menu opened from the bar pushes the chat card down with the height it had, the thread
//     included, and the page scrolls to the rest; closed again, the card fills the screen under the bar once more;
//   - on a low phone, a file with a long name sent in the conversation keeps the page as wide as the screen, with its
//     name cut short inside its bubble, also once the page is loaded again;
//   - in the footer, «Chat», the page on view, reads apart from the other links, as it does in the bar;
//   - on a computer whose scrollbar takes room (Bootstrap hides it under its window), the round button stays where it
//     is while the window opens and once it closes.
import { type Browser, devices, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import {
  androidPhone,
  chatPage,
  composerBox,
  DESK,
  emailField,
  expectRoomInFrame,
  messagesBy,
  openChat,
  PHONE,
  sendButton,
  teamAt,
  websiteChatSpec,
} from './chat-helpers';
import { FOUR_SIZES, horizontalOverflow } from './page-on-view';
import { A } from './stack';
import { baseline, forgetWebsiteAnswer, publishSite } from './website-helpers';

test.describe.configure({ mode: 'serial' });

websiteChatSpec({ open: true, website_button: true });

const heightOf = async (part: Locator): Promise<number> => (await part.boundingBox())!.height;
const footerLinks = (page: Page) => page.locator('footer[data-ep-section=footer] ul a');
const looks = (link: Locator) =>
  link.evaluate((el) => {
    const style = getComputedStyle(el);
    return `${style.color} ${style.fontWeight}`;
  });

test.beforeAll(async ({ browser }) => {
  // The template's sections are the bar's links, which make its menu tall on a phone.
  const owner = await teamAt(browser, '/');
  await publishSite(owner.context, baseline('classic'));
  forgetWebsiteAnswer('chat');
});

test('CHAT-F06: on a phone the website’s menu pushes the chat card down with its height, and closed the card fills the screen again', async ({ browser }) => {
  const { context, page } = await androidPhone(browser);
  try {
    await openChat(page);
    const card = page.getByTestId('chat-door');
    const thread = page.getByTestId('support-chat');
    const closed = { card: await heightOf(card), thread: await heightOf(thread) };
    expect(closed.card, 'the card fills the screen under the bar').toBeGreaterThan(PHONE.height / 2);

    await page.locator('.navbar-toggler').tap();
    const menu = page.locator('#ws-nav');
    await expect(menu).toHaveClass(/\bshow\b/);
    await expect(menu).not.toHaveClass(/\bcollapsing\b/);
    const bar = (await page.locator('header[data-ep-section=topbar]').boundingBox())!;
    expect(await heightOf(card), 'the card keeps its height under the open menu').toBeGreaterThanOrEqual(closed.card - 1);
    expect(await heightOf(thread), 'the messages keep their room').toBeGreaterThanOrEqual(closed.thread - 1);
    const pushed = (await card.boundingBox())!;
    expect(pushed.y, 'the card below the open menu').toBeGreaterThanOrEqual(bar.y + bar.height - 1);
    const below = (await page.locator('footer[data-ep-section=footer]').boundingBox())!;
    expect(below.y, 'the footer after the whole card, not over its box to write in').toBeGreaterThanOrEqual(pushed.y + pushed.height - 1);
    const reach = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(reach, 'the page scrolls to the rest of the card').toBeGreaterThan(pushed.y + pushed.height - PHONE.height);
    await capture(page, 'chat-page-site-chrome-phone-menu-open');

    await page.locator('.navbar-toggler').tap();
    await expect(menu).not.toHaveClass(/\bshow\b|\bcollapsing\b/);
    await expect.poll(() => heightOf(card), 'closed again, the card fills the screen').toBeLessThanOrEqual(closed.card + 1);
    expect(await heightOf(card)).toBeGreaterThanOrEqual(closed.card - 1);
    const footer = (await page.locator('footer[data-ep-section=footer]').boundingBox())!;
    expect(footer.y, 'the footer below the first screen').toBeGreaterThanOrEqual(PHONE.height - 1);
  } finally {
    await context.close();
  }
});

const LOW_PHONE = FOUR_SIZES[0];
const LONG_NAMED_PDF = {
  name: 'presupuesto-otra-peluqueria.pdf',
  mimeType: 'application/pdf',
  buffer: Buffer.from(`%PDF-1.4\n%${'0'.repeat(400)}\n1 0 obj << >> endobj\ntrailer << >>\n%%EOF\n`),
};

/** The page as wide as the low phone: the bar's menu button whole in sight, the card inside the screen with the sent
 *  message and the send button clear of its edges, and the file's name cut short inside its bubble. */
async function fitsTheLowPhone(page: Page, where: string): Promise<void> {
  await expect.poll(() => horizontalOverflow(page), { message: `${where}: no sideways scroll` }).toBeLessThanOrEqual(0);
  await expect(page.locator('.navbar-toggler'), `${where}: the bar's menu button`).toBeInViewport({ ratio: 1 });
  const card = (await chatPage(page).getByTestId('chat-door').boundingBox())!;
  expect(card.x + card.width, `${where}: the card's right edge on the screen`).toBeLessThanOrEqual(LOW_PHONE.width);
  const sent = messagesBy(page, 'customer').last();
  await expectRoomInFrame(page, [sent, sendButton(page)]);
  const file = sent.getByTestId('support-chat-file');
  await expect(file, `${where}: the file's size`).toContainText('kB');
  const name = file.getByText(LONG_NAMED_PDF.name);
  const cut = await name.evaluate((el) => el.scrollWidth > el.clientWidth);
  expect(cut, `${where}: the file's name cut short`).toBe(true);
}

test('CHAT-F07: on a low phone a file with a long name keeps the chat page as wide as the screen, also loaded again', async ({ browser }) => {
  const context = await browser.newContext({ ...devices['Pixel 7'], viewport: LOW_PHONE, locale: 'es-ES' });
  try {
    const page = await context.newPage();
    await openChat(page);
    await emailField(page).fill(`lucia.${Date.now()}@cliente.example`);
    await composerBox(page).fill('Hola, os mando el presupuesto que me han dado.');
    await sendButton(page).tap();
    await expect(emailField(page)).toHaveCount(0);
    await expect.poll(() => horizontalOverflow(page), { message: 'a text alone fits' }).toBeLessThanOrEqual(0);

    await chatPage(page).getByTestId('support-chat-attach-input').setInputFiles(LONG_NAMED_PDF);
    await composerBox(page).fill('¿Lo podéis mejorar?');
    await sendButton(page).tap();
    await expect(messagesBy(page, 'customer').last().getByTestId('support-chat-file')).toBeVisible({ timeout: 30_000 });
    await fitsTheLowPhone(page, 'just sent');
    await capture(page, 'chat-page-site-chrome-long-file-375');

    await page.reload();
    await expect(messagesBy(page, 'customer').last().getByTestId('support-chat-file')).toBeVisible();
    await fitsTheLowPhone(page, 'loaded again');
  } finally {
    await context.close();
  }
});

test('CHAT-F06: in the footer «Chat», the page on view, reads apart from the other links', async ({ browser }) => {
  const context = await browser.newContext({ locale: 'es-ES', viewport: PHONE });
  try {
    const page = await context.newPage();
    await openChat(page);
    const here = footerLinks(page).and(page.locator('[aria-current=page]'));
    await expect(here).toHaveText('Chat');
    const others = footerLinks(page).and(page.locator(':not([aria-current])'));
    expect(await others.count(), 'other links in the footer').toBeGreaterThan(0);
    const marked = await looks(here);
    for (const other of await others.all()) expect(await looks(other), `«${await other.textContent()}»`).not.toBe(marked);
    await page.locator('footer[data-ep-section=footer]').scrollIntoViewIfNeeded();
    await capture(page, 'chat-page-site-chrome-footer');
  } finally {
    await context.close();
  }
});

/** Chrome as the tests run it hides its scrollbars; a computer's takes room at the page's side. */
async function withScrollbar(browser: Browser): Promise<Browser> {
  return browser.browserType().launch({ channel: 'chrome', headless: true, ignoreDefaultArgs: ['--hide-scrollbars'] });
}

test('CHAT-F20: on a computer with a scrollbar, the round button stays put while the chat window opens and once it closes', async ({ browser }) => {
  const computer = await withScrollbar(browser);
  try {
    const page = await (await computer.newContext({ locale: 'es-ES', viewport: DESK })).newPage();
    expect((await page.goto(`${A}/`))?.status()).toBe(200);
    const scrollbar = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
    expect(scrollbar, 'the page’s scrollbar takes room').toBeGreaterThan(0);
    const button = page.locator('button[data-ep-chat]');
    const before = (await button.boundingBox())!;
    await button.click();
    await expect(page.locator('#ws-chat-window')).toHaveClass(/\bshow\b/);
    expect((await button.boundingBox())!.x, 'with the window open').toBeCloseTo(before.x, 0);
    await capture(page, 'chat-page-site-chrome-window-desk');
    await page.keyboard.press('Escape');
    await expect(page.locator('#ws-chat-window')).toBeHidden();
    expect((await button.boundingBox())!.x, 'with the window closed').toBeCloseTo(before.x, 0);
  } finally {
    await computer.close();
  }
});
