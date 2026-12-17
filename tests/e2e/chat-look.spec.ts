// flow: CHAT-F06 CHAT-F20
// The chat in the look of the business's published website, as a visitor without a session sees it in Spanish, in a
// hidden Chrome (chat-helpers.ts), with the website's chat button on:
//   - in each of the website's four templates, each with its palette and mode, on a device in dark mode, the chat page
//     at `/chat` wears the website's bar and footer as the website paints them: measured on both at 390, 834 and 1440,
//     the same edges, colours, letters of the name, links, «Entrar» and «Menú», with «Chat» marked; its background and
//     letters are the website's, the conversation is under the bar and the box to write in is on the first screen;
//   - the chat window over the website wears the website's colours and letters, without its bar and footer;
//   - on an Android phone, on the page and in the website's window, the box to write in stays in sight above the keyboard
//     and under nothing once tapped, and after sending the page is back at the top of its screen, with the message just
//     sent in sight;
//   - a notice (the link sent to an email that already has a conversation) reads in the colours of the website's mode,
//     a website in light on a device in dark and the other way round: its words at 4.5:1 at least, its icon at 3:1.
// Each size is captured: the website, the chat page and the window over the website.
import { expect, type FrameLocator, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import {
  androidPhone,
  boxAboveTheKeyboard,
  composerBox,
  contrastOnScreen,
  emailField,
  forgetChatLimits,
  inSightUncovered,
  openChat,
  PHONE,
  sentOnThePhone,
  teamAt,
  visitorWrites,
  websiteChatSpec,
  writeWithEmail,
} from './chat-helpers';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { expectSameChrome, TEMPLATE_LETTERS, TEMPLATES } from './public-site-chrome';
import { A } from './stack';
import { baseline, forgetWebsiteAnswer, publishSite } from './website-helpers';

test.describe.configure({ mode: 'serial' });

websiteChatSpec({ open: true, website_button: true });

/** Each template with a palette and mode of its own: a site in auto shows dark on the device in dark mode. */
const THEMES: Record<(typeof TEMPLATES)[number], { palette: string; mode: string }> = {
  classic: { palette: 'terracotta', mode: 'light' },
  modern: { palette: 'ocean', mode: 'auto' },
  minimal: { palette: 'sand', mode: 'light' },
  bold: { palette: 'midnight', mode: 'dark' },
};
const chatWindow = (page: Page) => page.locator('#ws-chat-window');
/** The chat page inside the window's frame. */
const inWindow = (page: Page): FrameLocator => page.frameLocator('#ws-chat-window iframe');

const backgroundOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).backgroundColor);
const fontOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).fontFamily);
const sizeOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).fontSize);

/** How far the resting label of the Ionic field `field` is from the middle of its text, up or down. */
function labelOffCentre(field: Locator): Promise<number> {
  return field.evaluate((el) => {
    const middle = (part: Element | null) => {
      const rect = part!.getBoundingClientRect();
      return rect.top + rect.height / 2;
    };
    return Math.abs(middle(el.querySelector('.label-text')) - middle(el.querySelector('input')));
  });
}

async function wearsTheWebsite(website: Page, chat: Page, at: { template: (typeof TEMPLATES)[number]; where: string; width: number }): Promise<void> {
  const { template, where } = at;
  await expectSameChrome(website, chat, { testid: 'chat-door', where, width: at.width });
  const footerLinks = chat.locator('[data-testid=chat-door-site-footer] ul a');
  const marked = await chat.locator('[data-testid=chat-door-site-footer] a[aria-current=page]').allTextContents();
  expect.soft(marked.map((label) => label.trim()), `«Chat» marked, ${where}`).toEqual(['Chat']);
  const colours = await footerLinks.evaluateAll((links) => links.map((link) => getComputedStyle(link).color));
  expect.soft(new Set(colours).size, `«Chat» stands out in the footer, ${where}`).toBe(2);
  expect.soft(await labelOffCentre(emailField(chat)), `the email’s label in the middle of its field, ${where}`).toBeLessThanOrEqual(2);
  expect.soft(await backgroundOf(chat.getByTestId('chat-door')), `background, ${where}`).toBe(await backgroundOf(website.locator('body')));
  expect.soft(await fontOf(chat.getByTestId('chat-column')), `text, ${where}`).toMatch(TEMPLATE_LETTERS[template].text);
  expect.soft(await fontOf(chat.getByTestId('chat-door-title')), `heading, ${where}`).toMatch(TEMPLATE_LETTERS[template].display);
  expect.soft(await sizeOf(chat.getByTestId('chat-door-title')), `«Chat», the heading under the bar, ${where}`).toBe('18px');
  const bar = await chat.getByTestId('chat-door-site-bar').boundingBox();
  const column = await chat.getByTestId('chat-column').boundingBox();
  expect.soft(column!.y, `the conversation under the bar, ${where}`).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
  await inSightUncovered(composerBox(chat), where);
}

async function windowWearsTheWebsite(website: Page, template: (typeof TEMPLATES)[number], where: string): Promise<void> {
  await website.locator('button[data-ep-chat]').click();
  await expect(chatWindow(website)).toHaveClass(/\bshow\b/);
  const chat = inWindow(website);
  await expect(chat.getByTestId('chat-door-title')).toHaveText('Chat');
  await expect(chat.getByTestId('chat-door-site-bar'), `no bar in the window, ${where}`).toHaveCount(0);
  await expect(chat.getByTestId('chat-door-site-footer'), `no footer in the window, ${where}`).toHaveCount(0);
  await expect(chat.getByTestId('chat-door-back'), `no way back in the window, ${where}`).toHaveCount(0);
  const windowColour = await backgroundOf(chatWindow(website).locator('.modal-content'));
  expect.soft(await backgroundOf(chat.getByTestId('chat-door')), `window background, ${where}`).toBe(windowColour);
  expect.soft(await fontOf(chat.getByTestId('chat-column')), `window text, ${where}`).toMatch(TEMPLATE_LETTERS[template].text);
  await expect(chat.getByTestId('chat-door-business-name')).toHaveText(/Pepe.s Bakery/i);
  expect.soft(await sizeOf(chat.getByTestId('chat-door-title')), `«Chat», a line under the name, ${where}`).toBe('13px');
  await expect(chat.locator('[data-testid=support-chat-input] textarea')).toBeInViewport({ ratio: 1 });
}

async function closeWindow(website: Page): Promise<void> {
  await chatWindow(website).locator('.btn-close').click();
  await expect(chatWindow(website)).toBeHidden();
}

test('CHAT-F06 CHAT-F20: in each template the chat page wears the website’s bar, footer, colours and letters, and its window its colours and letters', async ({ browser }) => {
  const owner = await teamAt(browser, '/');
  for (const template of TEMPLATES) {
    await publishSite(owner.context, { ...baseline(template), theme: { ...THEMES[template], custom: null } });
    forgetWebsiteAnswer('chat');
    // A browser of its own per template: the website lets a browser keep its page a minute.
    const context = await browser.newContext({ locale: 'es-ES', colorScheme: 'dark', viewport: PHONE });
    try {
      const website = await context.newPage();
      const chat = await context.newPage();
      for (const size of THREE_SIZES) {
        const where = `${template} ${size.label}`;
        await website.setViewportSize(size);
        await chat.setViewportSize(size);
        expect((await website.goto(`${A}/`))?.status()).toBe(200);
        expect((await chat.goto(`${A}/chat`))?.status()).toBe(200);
        await expect(emailField(chat)).toBeVisible();
        await wearsTheWebsite(website, chat, { template, where, width: size.width });
        expect.soft(await horizontalOverflow(chat), `no sideways scroll, ${where}`).toBeLessThanOrEqual(0);
        await capture(website, `chat-look-${template}-website-${size.label}`);
        await capture(chat, `chat-look-${template}-page-${size.label}`);
        await windowWearsTheWebsite(website, template, where);
        await capture(website, `chat-look-${template}-window-${size.label}`);
        await closeWindow(website);
      }
      const footer = chat.getByTestId('chat-door-site-footer');
      await footer.scrollIntoViewIfNeeded();
      await expect(footer).toBeInViewport();
      await capture(chat, `chat-look-${template}-page-footer-${THREE_SIZES.at(-1)!.label}`);
    } finally {
      await context.close();
    }
  }
});

test('CHAT-F06: on an Android phone the box to write in stays in sight above the keyboard once tapped, and once sent the page is back at its top', async ({ browser }) => {
  forgetWebsiteAnswer('chat');
  forgetChatLimits();
  const { context, page } = await androidPhone(browser);
  try {
    await page.goto(`${A}/chat`);
    await expect(shown(page).getByTestId('chat-door-site-bar')).toBeVisible();
    await boxAboveTheKeyboard(page);
    await capture(page, 'chat-look-phone-keyboard');
    await sentOnThePhone(page, `teclado.${Date.now()}@cliente.example`, '¿Abrís el domingo?');
    await expect(shown(page).getByTestId('chat-door-site-bar')).toBeInViewport({ ratio: 1 });
    await capture(page, 'chat-look-phone-sent');
  } finally {
    await context.close();
  }
});

test('CHAT-F20: on an Android phone, in the website’s window, the box to write in stays in sight above the keyboard, and once sent', async ({ browser }) => {
  forgetWebsiteAnswer('chat');
  forgetChatLimits();
  const { context, page } = await androidPhone(browser);
  try {
    await page.goto(`${A}/`);
    await page.locator('button[data-ep-chat]').tap();
    await expect(chatWindow(page)).toHaveClass(/\bshow\b/);
    const chat = inWindow(page).locator('body');
    await expect(chat.getByTestId('chat-door-title')).toHaveText('Chat');
    await boxAboveTheKeyboard(chat);
    await capture(page, 'chat-look-window-phone-keyboard');
    await sentOnThePhone(chat, `ventana.teclado.${Date.now()}@cliente.example`, '¿Tenéis terraza?');
    await capture(page, 'chat-look-window-phone-sent');
  } finally {
    await context.close();
  }
});

/** A website in light and a device in dark, and the other way round. */
const CROSSED = [
  { name: 'light-site-dark-device', template: 'classic', theme: { palette: 'terracotta', mode: 'light' }, device: 'dark' },
  { name: 'dark-site-light-device', template: 'modern', theme: { palette: 'ocean', mode: 'dark' }, device: 'light' },
] as const;

test('CHAT-F06: a notice reads in the colours of the website’s mode, also when the device is in the other one', async ({ browser }) => {
  const owner = await teamAt(browser, '/');
  for (const crossed of CROSSED) {
    await publishSite(owner.context, { ...baseline(crossed.template), theme: { ...crossed.theme, custom: null } });
    forgetWebsiteAnswer('chat');
    const email = `aviso.${crossed.name}.${Date.now()}@cliente.example`;
    await visitorWrites(browser, email, '¿Hacéis envíos?');
    forgetChatLimits();
    const context = await browser.newContext({ locale: 'es-ES', colorScheme: crossed.device, viewport: PHONE });
    try {
      const page = await context.newPage();
      await openChat(page);
      await writeWithEmail(page, email, 'Otra pregunta');
      const notice = shown(page).getByTestId('chat-start-emailed');
      await expect(notice).toBeVisible();
      expect.soft(await contrastOnScreen(notice.locator('.body')), `the notice’s words, ${crossed.name}`).toBeGreaterThanOrEqual(4.5);
      expect.soft(await contrastOnScreen(notice.locator('.icon')), `the notice’s icon, ${crossed.name}`).toBeGreaterThanOrEqual(3);
      await capture(page, `chat-look-notice-${crossed.name}`);
    } finally {
      await context.close();
    }
  }
});
