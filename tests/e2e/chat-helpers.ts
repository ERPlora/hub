// The chat's specs: `a` named as a business with the Chat on, the team signed in in Spanish, the customer's page in a
// browser of its own, without a session, in the language of that browser, and the conversations as the team's API and
// the business's database say them.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { type Browser, type BrowserContext, devices, expect, type Frame, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { type Registration, registerBusinessIn, registrationOf } from './business';
import { capture } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { A } from './stack';
import { type Site, siteBackOffline } from './website-helpers';

export const CHAT_APPS = ['customer', 'chat'] as const;
export const CHAT_PAGE = `${A}/chat`;
export const DESK = { width: 1440, height: 900 };

/** The name `a` goes by while a chat spec runs: the chat page and the words of the website carry it. */
export const BUSINESS = 'Salón Aurora';

/** The windows the specs open as the team, closed after each test: an open one keeps its live stream. */
const opened: BrowserContext[] = [];

/** The owner of `a`, signed in in Spanish at `size` (a desk's by default) on `next`. */
export async function teamAt(browser: Browser, next: string, size = DESK): Promise<{ context: BrowserContext; page: Page }> {
  const signed = await signedInSpanish(browser, size, next);
  opened.push(signed.context);
  return signed;
}

/** Closes every window `teamAt` opened. */
export async function closeWindows(): Promise<void> {
  for (const context of opened.splice(0)) await context.close();
}

/** What the tests of a chat spec share: the customer's browser, open for the whole file. */
export interface ChatSpec {
  customer: { context: BrowserContext; page: Page };
}

interface ChatSpecOptions {
  apps?: readonly string[];
  before?: (owner: BrowserContext) => Promise<void>;
  after?: (owner: BrowserContext) => Promise<void>;
}

/** Registers the hooks of a chat spec. Before its tests: `a` named `BUSINESS` with `apps` on, the door's limits
 *  forgotten and the customer's browser open. After them, all put back as found. */
export function chatSpec({ apps = CHAT_APPS, before, after }: ChatSpecOptions = {}): ChatSpec {
  const turnedOn: string[] = [];
  const kept = {} as ChatSpec;
  let found: Registration | undefined;
  test.beforeAll(async ({ browser }) => {
    found = registrationOf('a');
    await registerBusinessIn({ ...found, name: BUSINESS }, found.country);
    expect(psql("select name from base_hub where slug = 'a'")).toBe(BUSINESS);
    const { context } = await teamAt(browser, '/');
    await turnOnMissing(context, A, apps, turnedOn);
    forgetChatLimits();
    await before?.(context);
    await closeWindows();
    kept.customer = await customerBrowser(browser);
  });
  test.afterEach(() => closeWindows());
  test.afterAll(async ({ browser }) => {
    try {
      await kept.customer?.context.close();
      forgetChatLimits();
      const { context } = await teamAt(browser, '/');
      try {
        await after?.(context);
      } finally {
        await turnOffTurnedOn(context, A, turnedOn);
      }
      await closeWindows();
    } finally {
      if (found) await registerBusinessIn(found, found.country);
    }
  });
  return kept;
}

/** `name` captured as `chat-<name>-<size>` at each of the three sizes once `ready` passes, with nothing past the right
 *  edge; back at a desk after. */
export async function atEachSize(page: Page, name: string, ready: () => Promise<void>): Promise<void> {
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await ready();
    await expect.poll(() => horizontalOverflow(page), { message: `${name} ${size.label}: no sideways scroll` }).toBeLessThanOrEqual(0);
    await capture(page, `chat-${name}-${size.label}`);
  }
  await page.setViewportSize(DESK);
}

type ChatSettings = { open?: boolean; website_button?: boolean };

/** The chat's settings saved through the API, as «Save» sends them. */
export async function chatSettings(context: BrowserContext, body: ChatSettings): Promise<void> {
  const saved = await api(context, A, 'POST', '/chat/settings/update', body);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** A chat spec with the business's website on and published, then the chat's `settings` if given; after its tests the
 *  chat's website button goes off and the site back offline as it was found. */
export function websiteChatSpec(settings?: ChatSettings): ChatSpec {
  let found: Site | undefined;
  return chatSpec({
    apps: [...CHAT_APPS, 'website'],
    before: async (owner) => {
      const site = await api<Site>(owner, A, 'GET', '/website/site');
      expect(site.status).toBe(200);
      found = site.data;
      const published = await api(owner, A, 'POST', '/website/site/publish');
      expect(published.status, JSON.stringify(published.data)).toBe(200);
      if (settings) await chatSettings(owner, settings);
    },
    after: async (owner) => {
      await chatSettings(owner, { open: true, website_button: false });
      if (found) await siteBackOffline(owner, found);
    },
  });
}

/** A customer's browser with no session, in Spanish, at `size` (a desk's by default). */
export async function customerBrowser(browser: Browser, size = DESK): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: size, locale: 'es-ES' });
  return { context, page: await context.newPage() };
}

/** The chat page opened in `page` (with `link`, the rest of an email's link: `/<key>`, `/<key>?emails=off`), once it has
 *  its business. */
export async function openChat(page: Page, link = ''): Promise<void> {
  await page.goto(`${CHAT_PAGE}${link}`);
  await expect(page.getByTestId('chat-door-loading')).toHaveCount(0);
  await expect(page.getByTestId('chat-door-title')).toHaveText('Chat');
}

/** The customer's chat page, Bootstrap without Ionic: its main, which holds the one card. */
export const chatPage = (page: Page): Locator => page.locator('main[data-ep-page]');

export const composerBox = (scope: Page | Locator): Locator => inView(scope).locator('[data-testid=support-chat-input] textarea');
export const sendButton = (scope: Page | Locator): Locator => inView(scope).getByTestId('support-chat-send');
export const draftFiles = (scope: Page | Locator): Locator => inView(scope).getByTestId('support-chat-draft-file');
export const sendFailed = (scope: Page | Locator): Locator => inView(scope).getByTestId('support-chat-send-failed');
export const emailField = (page: Page): Locator => inView(page).getByTestId('chat-start-email');

/** The messages of the conversation by whoever wrote them. */
export const messagesBy = (scope: Page | Locator, author: 'customer' | 'agent'): Locator =>
  inView(scope).locator(`[data-testid=support-chat-message][data-author=${author}]`);

/** What is on view of `scope`: the customer's chat page, the team's page without what the screens Ionic keeps underneath
 *  hold, or a window as it is. */
function inView(scope: Page | Locator): Locator {
  return 'goto' in scope ? chatPage(scope).or(shown(scope)).first() : scope;
}

/** Each of `parts` keeps at least 8 px from the sides and the bottom of the chat page's card: nothing touches its edge. */
export async function expectRoomInFrame(page: Page, parts: Locator[]): Promise<void> {
  const frame = await chatPage(page).getByTestId('chat-door').boundingBox();
  for (const part of parts) {
    const box = await part.boundingBox();
    expect(frame && box, 'the frame and its part, laid out').toBeTruthy();
    const gaps = { left: box!.x - frame!.x, right: frame!.x + frame!.width - box!.x - box!.width, bottom: frame!.y + frame!.height - box!.y - box!.height };
    expect(Math.min(gaps.left, gaps.right, gaps.bottom), `${part}: ${JSON.stringify(gaps)} from the frame`).toBeGreaterThanOrEqual(8);
  }
}

/** A phone's screen, 390 px wide. */
export const PHONE = { width: 390, height: 844 };
/** A phone's keyboard, as tall as Android's. */
export const KEYBOARD = 290;

/** An Android phone without a session, in Spanish. */
export async function androidPhone(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ...devices['Pixel 7'], viewport: PHONE, locale: 'es-ES' });
  return { context, page: await context.newPage() };
}

/** `box` is in the window and nothing covers its middle. */
export async function inSightUncovered(box: Locator, where: string): Promise<void> {
  await expect(box, `the box to write in, ${where}`).toBeInViewport({ ratio: 1 });
  const covered = await box.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const top = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return !(top && (el.contains(top) || top.contains(el)));
  });
  expect(covered, `nothing over the box to write in, ${where}`).toBe(false);
}

/** The page's viewport says Chrome on Android to leave the page only what is above the keyboard
 *  (`interactive-widget=resizes-content`); `scope` is a page, or the body of the frame of the website's window. */
function viewportOf(scope: Page | Locator): Locator {
  // From the frame's body, by its document's head (a chained XPath is relative to the body).
  return 'goto' in scope ? scope.locator('meta[name=viewport]') : scope.locator('xpath=../head/meta[@name="viewport"]');
}

/** The box to write in of `scope` tapped on the phone, and the keyboard out: Chrome on Android leaves the page what is
 *  above the keyboard, as the page's viewport asks, and the box is still in sight with nothing over it. */
export async function boxAboveTheKeyboard(scope: Page | Locator, page: Page): Promise<void> {
  await expect(viewportOf(scope)).toHaveAttribute('content', /interactive-widget=resizes-content/);
  await inSightUncovered(composerBox(scope), 'before tapping it');
  await composerBox(scope).tap();
  await expect(composerBox(scope)).toBeFocused();
  await page.setViewportSize({ width: PHONE.width, height: PHONE.height - KEYBOARD });
  await inSightUncovered(composerBox(scope), 'with the keyboard out');
}

/** On the phone, `text` sent with `email` from the box above the keyboard: the keyboard gone, the page is where it was,
 *  at the top of its screen, with the message just sent and the box in sight. */
export async function sentOnThePhone(scope: Page | Locator, page: Page, sent: { email: string; text: string }): Promise<void> {
  await inView(scope).getByTestId('chat-start-email').fill(sent.email);
  await composerBox(scope).fill(sent.text);
  await sendButton(scope).tap();
  await expect(inView(scope).getByTestId('chat-start-email')).toHaveCount(0);
  await expect(messagesBy(scope, 'customer')).toHaveCount(1);
  await page.setViewportSize(PHONE);
  await expect(messagesBy(scope, 'customer')).toBeInViewport({ ratio: 1 });
  await inSightUncovered(composerBox(scope), 'after sending');
  expect(await page.evaluate(() => window.scrollY), 'the page at the top of its screen').toBe(0);
}

/** The chat page as served with reCAPTCHA on (the stack runs with it off): its door's block names a site key, and
 *  Google's script is a stand-in that answers at once and, as Google's does, puts its badge in a box of its own at the
 *  end of the body. The block is rewritten once the HTML is parsed, before the page's module runs; a page handed over
 *  by `route.fulfill` would lose its right to reach Vite on the loopback. A script's text is a Trusted Types sink: the
 *  block becomes an element of its own with the same id, which the page reads alike. */
export async function withRecaptcha(context: BrowserContext): Promise<void> {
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
  const google = [
    'window.grecaptcha = { enterprise: { ready: (done) => done(), execute: async () => "e2e-token" } };',
    'const holder = document.createElement("div");',
    'const badge = document.createElement("div");',
    'badge.className = "grecaptcha-badge";',
    'badge.style.cssText = "width: 256px; height: 60px; position: fixed; bottom: 14px; right: 14px";',
    'holder.append(badge);',
    'document.body.append(holder);',
  ].join('\n');
  await context.route('https://www.google.com/recaptcha/**', (route) => route.fulfill({ contentType: 'text/javascript', body: google }));
}

/** The chat page's card takes the `height` it is given but for `room` (a page's own margins), whatever the body holds
 *  after it. */
export async function cardFills(card: Locator, height: number, where: string, room = 1): Promise<void> {
  const box = (await card.boundingBox())!;
  expect(box.height, `the card fills the page, ${where}`).toBeGreaterThanOrEqual(height - room);
}

/** WCAG contrast of `part`'s text (or icon) against what shows behind it: its ancestors' backgrounds, those that let
 *  the one under them show through laid over it. */
export function contrastOnScreen(part: Locator): Promise<number> {
  return part.evaluate((el) => {
    const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const rgba = (css: string): number[] => {
      ink.clearRect(0, 0, 1, 1);
      ink.fillStyle = css;
      ink.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ink.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top: number[], below: number[]) => top.slice(0, 3).map((value, i) => value * top[3] + below[i] * (1 - top[3]));
    const layers: number[][] = [];
    for (let node: Element | null = el; node; node = node.parentElement) {
      const colour = rgba(getComputedStyle(node).backgroundColor);
      if (colour[3] > 0) layers.push(colour);
      if (colour[3] === 1) break;
    }
    const behind = layers.reduceRight<number[]>((below, layer) => [...over(layer, below), 1], [255, 255, 255, 1]);
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.slice(0, 3).map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const [fg, bg] = [luminance(over(rgba(getComputedStyle(el).color), behind)), luminance(behind)];
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
}

/** `text` written in the box and sent: it is the newest message of `author` on view. */
export async function sendText(scope: Page | Locator, text: string, author: 'customer' | 'agent' = 'customer'): Promise<void> {
  await composerBox(scope).fill(text);
  await sendButton(scope).click();
  await expect(messagesBy(scope, author).last()).toContainText(text);
  await expect(composerBox(scope)).toHaveValue('');
}

/** A new conversation: `email` above the box and `text` sent with it, as a customer starts one. */
export async function startChat(page: Page, email: string, text: string): Promise<void> {
  await emailField(page).fill(email);
  await sendText(page, text);
  await expect(emailField(page)).toHaveCount(0);
}

/** `text` sent with `email` above the box, from a browser without the conversation's key. */
export async function writeWithEmail(page: Page, email: string, text: string): Promise<void> {
  await emailField(page).fill(email);
  await composerBox(page).fill(text);
  await sendButton(page).click();
}

/** A visitor of the chat page, in a browser of their own, starts a conversation with `text`. */
export async function visitorWrites(browser: Browser, email: string, text: string): Promise<void> {
  forgetChatLimits();
  const visitor = await customerBrowser(browser);
  try {
    await openChat(visitor.page);
    await startChat(visitor.page, email, text);
  } finally {
    await visitor.context.close();
  }
}

/** `text` answered by the team in the conversation `id`, through the team's API. */
export async function teamAnswers(context: BrowserContext, id: string, text: string): Promise<void> {
  const sent = await api(context, A, 'POST', '/chat/messages/send', { conversation_id: id, text, client_key: randomUUID() });
  expect(sent.status, JSON.stringify(sent.data)).toBe(200);
}

/** From the next page `context` loads, counts the notes the Web Audio of each page and frame is asked to play, and still
 *  plays them: what the chime rings, two notes each time. */
export async function countNotes(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    const scope = window as unknown as { __chatNotes: number; AudioContext: typeof AudioContext };
    scope.__chatNotes = 0;
    const Real = scope.AudioContext;
    scope.AudioContext = class extends Real {
      createOscillator(): OscillatorNode {
        scope.__chatNotes += 1;
        return super.createOscillator();
      }
    };
  });
}

/** The notes the chime of `target`, a page or a frame of it, has rung since it loaded (`countNotes`). */
export const notes = (target: Page | Frame): Promise<number> =>
  target.evaluate(() => (window as unknown as { __chatNotes: number }).__chatNotes);

/** A photo drawn in the browser and saved as a PNG named `name`, as one picked from a phone's gallery. */
export async function photo(page: Page, name: string): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const dataUrl = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 320;
    const pen = canvas.getContext('2d')!;
    const tint = pen.createLinearGradient(0, 0, 480, 320);
    tint.addColorStop(0, '#7b2d26');
    tint.addColorStop(1, '#d9a066');
    pen.fillStyle = tint;
    pen.fillRect(0, 0, 480, 320);
    return canvas.toDataURL('image/png');
  });
  return { name, mimeType: 'image/png', buffer: Buffer.from(dataUrl.split(',')[1], 'base64') };
}

/** The key of the conversation this browser keeps for `a`, or `''`: the provisional key of the conversation it
 *  started, or the key of the email's link it opened. */
export const keptKey = (page: Page): Promise<string> => page.evaluate(() => localStorage.getItem('chat.key.a') ?? '');

/** The key the link of `email`'s emails carries for `a` (`/chat/<key>`), as the Hub signs it: only its emails carry
 *  it, so a spec reads it as the Hub writes it. */
export function emailLink(email: string): string {
  const code = `
from apps.chat.keys import key_for
from base.operations import hub_id
from live.context import Scope
print(key_for(hub_id(Scope("host", "a")), ${JSON.stringify(email)}))
`;
  const printed = execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, encoding: 'utf8' });
  return printed.trim().split('\n').at(-1) ?? '';
}

/** `text` sent `times` times through the chat page's door, as its script sends a message: the device's real calls. */
export async function sendThroughTheDoor(page: Page, text: string, times: number): Promise<number[]> {
  return page.evaluate(
    async ({ text, times }) => {
      const key = localStorage.getItem('chat.key.a') ?? '';
      const csrf = /(?:^|;\s*)csrftoken=([^;]+)/.exec(document.cookie)?.[1] ?? '';
      const statuses: number[] = [];
      for (let n = 1; n <= times; n++) {
        const answer = await fetch('/p/a/api/chat.public.send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRFToken': csrf },
          body: JSON.stringify({ key, text: `${text} ${n}`, client_key: crypto.randomUUID() }),
        });
        statuses.push(answer.status);
      }
      return statuses;
    },
    { text, times },
  );
}

/** What the page's door has counted of this machine and of `a`, forgotten, as when its minutes have passed: every visit
 *  of the run comes from 127.0.0.1, one device, and a run starts more conversations than it may in an hour. */
export function forgetChatLimits(): void {
  const code = `
import hashlib, hmac
from django.conf import settings
from django.core.cache import cache
from base import throttle
device = hmac.new(settings.SECRET_KEY.encode(), b"127.0.0.1", hashlib.sha256).hexdigest()
for name in (f"chat:a:{device}:messages", f"chat:a:{device}:conversations", "chat:a:messages"):
    cache.delete(throttle.KEY_PREFIX + name)
`;
  execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, encoding: 'utf8' });
}

/** A conversation as the team's list gives it. */
export interface Conversation {
  id: string;
  email: string;
  display_name: string;
  status: 'open' | 'closed';
  unread: boolean;
  replies_left: number;
  emails: boolean;
  blocked: boolean;
}

/** The conversation of `email` the team's list gives first (the newest), or undefined. */
export async function conversationOf(context: BrowserContext, email: string): Promise<Conversation | undefined> {
  const listed = await api<{ rows: Conversation[] }>(context, A, 'GET', `/chat/conversations?search=${encodeURIComponent(email)}`);
  expect(listed.status, JSON.stringify(listed.data)).toBe(200);
  return listed.data.rows.find((row) => row.email === email);
}

/** Every conversation of `a` read by the team, as opening each one leaves it: the bell counts none. */
export async function readEveryConversation(context: BrowserContext): Promise<void> {
  const listed = await api<{ rows: Conversation[] }>(context, A, 'GET', '/chat/conversations?unread=true&limit=100');
  expect(listed.status, JSON.stringify(listed.data)).toBe(200);
  for (const row of listed.data.rows) {
    const read = await api(context, A, 'POST', '/chat/conversations/read', { conversation_id: row.id });
    expect(read.status, JSON.stringify(read.data)).toBe(200);
  }
}

/** The row of the team's list for the conversation `id`. */
export const conversationRow = (page: Page, id: string): Locator =>
  shown(page).locator(`[data-testid=chat-conversations-row][data-id="${id}"]`);

/** The window of the conversation over the team's list: Ionic presents it outside the page on view. (The topbar's chat
 *  window is another `ion-modal.chat-window`, always in the page while Chat is on.) */
export const conversationWindow = (page: Page): Locator => page.locator('ion-modal[data-testid=chat-window]');

/** The topbar's chat window, over whatever screen is on view: Ionic presents it outside the page on view. */
export const barWindow = (page: Page): Locator => page.locator('ion-modal[data-testid=chat-bar-window]');

/** The rows of the conversations' list in the topbar's chat window. */
export const barRows = (page: Page): Locator => barWindow(page).locator('[data-testid=chat-bar-conversations-row]');

/** The team's chat window `window` fills a phone's screen at `size`, as a long form does. */
export async function expectWindowFillsThePhone(window: Locator, size: { width: number; height: number }): Promise<void> {
  await expect
    .poll(async () => window.locator('.ep-form-modal__content').boundingBox(), { message: 'the window fills the phone' })
    .toMatchObject({ x: 0, y: 0, width: size.width, height: size.height });
}

/** Where the email of the customer's message `text` is, the link of its conversation when it was written with the email
 *  and no key: `sent`, `queued`… or `''` for none. */
export const customerMessageEmail = (text: string): string =>
  psql(`select email_status from chat_message where author = 'customer' and text = '${text}'`);

/** Where the email of the newest answer of the team in the conversation `id` is: `sent`, `queued`… or `''` for none. */
export const newestAnswerEmail = (id: string): string =>
  psql(`select email_status from chat_message where conversation_id = '${id}' and author = 'team' order by created_at desc limit 1`);
