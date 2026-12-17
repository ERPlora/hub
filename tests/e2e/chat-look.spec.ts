// flow: CHAT-F06 CHAT-F20
// The chat in the look of the business's published website, as a visitor without a session sees it in Spanish, in a
// hidden Chrome (chat-helpers.ts), with the website's chat button on:
//   - in each of the website's four templates, each with its palette and mode, on a device in dark mode, the chat page
//     at `/chat` wears the website's own bar and footer: measured on both at 390, 834 and 1440, the same edges, colours,
//     letters of the name, links, «Entrar» and «Menú», with «Chat» marked; the one card under the bar has the website's
//     background, letters and main colour (its send button), the box to write in is on the first screen and the footer
//     comes below it;
//   - the chat window over the website is one card: the chat page fills the window's box, with its one header (the
//     name, «Chat» and the close button in a row) on the website's colours and letters, without its bar and footer, and
//     the box's corners round from the tablet up;
//   - on an Android phone, on the page and in the website's window, the box to write in stays in sight and under nothing
//     once tapped and with the keyboard out (Chrome leaves the page what is above it), and after sending the page is
//     still at its top, with the message just sent in sight;
//   - a notice (the link sent to an email that already has a conversation) reads in the colours of the website's mode,
//     a website in light on a device in dark and the other way round: its words at 4.5:1 at least;
//   - with reCAPTCHA on (its block and Google's script stood in for: the stack runs with it off), Google's words and
//     links stand under the box, on the page and in the window, in place of its badge.
// Each size is captured: the website, the chat page and the window over the website.
import { type BrowserContext, expect, type FrameLocator, type Locator, type Page, test } from '@playwright/test';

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
  sendButton,
  sentOnThePhone,
  teamAt,
  visitorWrites,
  websiteChatSpec,
  writeWithEmail,
} from './chat-helpers';
import { horizontalOverflow, THREE_SIZES } from './page-on-view';
import { expectSameChrome, TEMPLATE_LETTERS, TEMPLATES, WEBSITE_CHROME } from './public-site-chrome';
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
const topbar = (page: Page) => page.locator('header[data-ep-section=topbar]');

const backgroundOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).backgroundColor);
const fontOf = (target: Locator) => target.evaluate((el) => getComputedStyle(el).fontFamily);
const radiusOf = (target: Locator) => target.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));

async function wearsTheWebsite(website: Page, chat: Page, at: { template: (typeof TEMPLATES)[number]; where: string; width: number }): Promise<void> {
  const { template, where } = at;
  await expectSameChrome(website, chat, { parts: WEBSITE_CHROME, where, width: at.width });
  const marked = await chat.locator('footer[data-ep-section=footer] a[aria-current=page]').allTextContents();
  expect.soft(marked.map((label) => label.trim()), `«Chat» marked, ${where}`).toEqual(['Chat']);
  const card = chat.getByTestId('chat-door');
  expect.soft(await chat.locator('main[data-ep-page] header').count(), `one header in the card, ${where}`).toBe(1);
  expect.soft(await backgroundOf(card), `background, ${where}`).toBe(await backgroundOf(website.locator('body')));
  expect.soft(await fontOf(card), `text, ${where}`).toMatch(TEMPLATE_LETTERS[template].text);
  expect.soft(await fontOf(chat.getByTestId('chat-door-title')), `heading, ${where}`).toMatch(TEMPLATE_LETTERS[template].display);
  expect
    .soft(await backgroundOf(sendButton(chat)), `send in the website’s main colour, ${where}`)
    .toBe(await backgroundOf(website.locator('button[data-ep-chat]')));
  const bar = (await topbar(chat).boundingBox())!;
  const box = (await card.boundingBox())!;
  expect.soft(box.y, `the card under the bar, ${where}`).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  const footer = (await chat.locator('footer[data-ep-section=footer]').boundingBox())!;
  expect.soft(footer.y, `the footer below the first screen, ${where}`).toBeGreaterThanOrEqual(chat.viewportSize()!.height - 1);
  await inSightUncovered(composerBox(chat), where);
}

async function windowWearsTheWebsite(website: Page, template: (typeof TEMPLATES)[number], at: { where: string; width: number }): Promise<void> {
  const { where } = at;
  await website.locator('button[data-ep-chat]').hover();
  await expect(chatWindow(website).locator('iframe'), `loaded as the pointer nears the button, ${where}`).toHaveAttribute('src', '/chat?embed=1');
  await website.locator('button[data-ep-chat]').click();
  await expect(chatWindow(website)).toHaveClass(/\bshow\b/);
  const chat = inWindow(website);
  await expect(chat.getByTestId('chat-door-title')).toHaveText('Chat');
  await expect(chat.locator('[data-ep-section]'), `no bar nor footer in the window, ${where}`).toHaveCount(0);
  await expect(chat.getByTestId('chat-door-back'), `no way back in the window, ${where}`).toHaveCount(0);
  await expect(chatWindow(website).locator('.modal-header'), `no header of the window’s own, ${where}`).toHaveCount(0);
  const content = chatWindow(website).locator('.modal-content');
  expect.soft(await backgroundOf(chat.getByTestId('chat-door')), `one background, ${where}`).toBe(await backgroundOf(content));
  expect.soft(await fontOf(chat.getByTestId('chat-door')), `window text, ${where}`).toMatch(TEMPLATE_LETTERS[template].text);
  await expect(chat.getByTestId('chat-door-business-name')).toHaveText(/Pepe.s Bakery/i);
  const name = (await chat.getByTestId('chat-door-business-name').boundingBox())!;
  const close = (await chat.getByTestId('chat-door-close').boundingBox())!;
  expect.soft(close.y < name.y + name.height && close.y + close.height > name.y, `the name and the close button in a row, ${where}`).toBe(true);
  const frame = (await chatWindow(website).locator('iframe').boundingBox())!;
  const inside = await content.evaluate((el) => ({ width: el.clientWidth, height: el.clientHeight }));
  expect.soft(Math.abs(frame.height - inside.height) + Math.abs(frame.width - inside.width), `the page fills the window’s box, ${where}`).toBeLessThanOrEqual(1);
  if (at.width >= 576) expect.soft(await radiusOf(content), `the window’s corners round, ${where}`).toBeGreaterThan(0);
  await expect(chat.locator('[data-testid=support-chat-input] textarea')).toBeInViewport({ ratio: 1 });
}

async function closeWindow(website: Page): Promise<void> {
  await inWindow(website).getByTestId('chat-door-close').click();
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
        await windowWearsTheWebsite(website, template, { where, width: size.width });
        await capture(website, `chat-look-${template}-window-${size.label}`);
        await closeWindow(website);
      }
      const footer = chat.locator('footer[data-ep-section=footer]');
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
    await expect(topbar(page)).toBeVisible();
    await boxAboveTheKeyboard(page, page);
    await capture(page, 'chat-look-phone-keyboard');
    await sentOnThePhone(page, page, { email: `teclado.${Date.now()}@cliente.example`, text: '¿Abrís el domingo?' });
    await expect(topbar(page)).toBeInViewport({ ratio: 1 });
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
    await boxAboveTheKeyboard(chat, page);
    await capture(page, 'chat-look-window-phone-keyboard');
    await sentOnThePhone(chat, page, { email: `ventana.teclado.${Date.now()}@cliente.example`, text: '¿Tenéis terraza?' });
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
      const notice = page.getByTestId('chat-start-emailed');
      await expect(notice).toBeVisible();
      expect.soft(await contrastOnScreen(notice), `the notice’s words, ${crossed.name}`).toBeGreaterThanOrEqual(4.5);
      await capture(page, `chat-look-notice-${crossed.name}`);
    } finally {
      await context.close();
    }
  }
});

/** The chat page as served with reCAPTCHA on (the stack runs with it off): its door's block names a site key, and
 *  Google's script is a stand-in that answers at once. The block is rewritten once the HTML is parsed, before the
 *  page's module runs; a page handed over by `route.fulfill` would lose its right to reach Vite on the loopback. A
 *  script's text is a Trusted Types sink: the block becomes an element of its own with the same id, which the page
 *  reads alike. */
async function withRecaptcha(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    document.addEventListener('readystatechange', () => {
      const served = document.getElementById('public-door');
      if (document.readyState !== 'interactive' || !served) return;
      const recaptcha = { site_key: 'e2e-site-key', actions: { 'chat.public.send': 'chat_public_send' } };
      const block = document.createElement('div');
      block.id = 'public-door';
      block.hidden = true;
      block.textContent = JSON.stringify({ ...JSON.parse(served.textContent ?? '{}'), recaptcha });
      served.replaceWith(block);
    });
  });
  await context.route('https://www.google.com/recaptcha/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: 'window.grecaptcha = { enterprise: { ready: (done) => done(), execute: async () => "e2e-token" } };',
    }),
  );
}

test('CHAT-F06 CHAT-F20: with reCAPTCHA on, Google’s words stand under the box instead of its badge, on the page and in the window', async ({ browser }) => {
  forgetWebsiteAnswer('chat');
  const context = await browser.newContext({ locale: 'es-ES', viewport: PHONE });
  try {
    await withRecaptcha(context);
    const page = await context.newPage();
    await page.goto(`${A}/chat`);
    const words = page.getByTestId('chat-recaptcha');
    await expect(words).toHaveText(/protegido por reCAPTCHA.*Política de privacidad.*Condiciones del servicio de Google/);
    await expect(words.getByRole('link', { name: 'Política de privacidad' })).toHaveAttribute('href', 'https://policies.google.com/privacy');
    await expect(words.getByRole('link', { name: 'Condiciones del servicio' })).toHaveAttribute('href', 'https://policies.google.com/terms');
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await inSightUncovered(composerBox(page), `with reCAPTCHA, ${size.label}`);
      await expect(words).toBeInViewport();
      await capture(page, `chat-look-recaptcha-page-${size.label}`);
    }
    await page.goto(`${A}/`);
    await page.locator('button[data-ep-chat]').click();
    await expect(chatWindow(page)).toHaveClass(/\bshow\b/);
    await expect(inWindow(page).getByTestId('chat-recaptcha')).toBeVisible();
    await capture(page, `chat-look-recaptcha-window-${THREE_SIZES.at(-1)!.label}`);
  } finally {
    await context.close();
  }
});
