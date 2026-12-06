// The chat's specs: the business's chat account on the run's fake mail servers (email-inbox-helpers.ts), its settings,
// and the customer's page in a browser of its own, without a session, in the language of that browser.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { type Registration, registerBusinessIn, registrationOf } from './business';
import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow, shown, THREE_SIZES } from './page-on-view';
import { HUB_DIR } from './paths';
import { psql } from './psql';
import { A } from './stack';
import { closeWindows, connectAccount, FAKE_MAIL, fakeMailUp, forgetAccounts, ownerAt, readMailboxes } from './email-inbox-helpers';

export const CHAT_ACCOUNT = 'citas@salon.example';
export const OTHER_ACCOUNT = 'info@salon.example';
export const CHAT_APPS = ['customer', 'email_inbox', 'chat'] as const;
export const CHAT_PAGE = `${A}/p/a/chat`;
const DESK = { width: 1440, height: 900 };

/** The name `a` goes by while a chat spec runs: the chat page, its subject and its words carry it. */
export const BUSINESS = 'Salón Aurora';

/** `a` registered as `BUSINESS`, the way erplora.com registers it; its registration as found, to put back after. */
export async function namedBusiness(): Promise<Registration> {
  const found = registrationOf('a');
  await registerBusinessIn({ ...found, name: BUSINESS }, found.country);
  expect(psql("select name from base_hub where slug = 'a'")).toBe(BUSINESS);
  return found;
}

/** `a` registered again as it was found. */
async function nameBack(found: Registration | undefined): Promise<void> {
  if (found) await registerBusinessIn(found, found.country);
}

/** What the tests of a chat spec share: the customer's browser, open for the whole file. */
export interface ChatSpec {
  customer: { context: BrowserContext; page: Page };
}

/** How a chat spec starts: the apps it needs, whether the chat opens with its account, and what it does with the
 *  owner's browser once all is ready (`before`) and before all is put back (`after`). */
interface ChatSpecOptions {
  apps?: readonly string[];
  open?: boolean;
  before?: (owner: BrowserContext) => Promise<void>;
  after?: (owner: BrowserContext) => Promise<void>;
}

/** Registers the hooks of a chat spec. Before its tests: `a` named `BUSINESS` with `apps` on, its accounts forgotten,
 *  the chat's account connected and read once (its history comes then; what the chat leaves after it is new) and saved
 *  as the chat's when `open`, the door's limits forgotten and the customer's browser open. After them, all put back. */
export function chatSpec({ apps = CHAT_APPS, open = true, before, after }: ChatSpecOptions = {}): ChatSpec {
  const turnedOn: string[] = [];
  const kept = {} as ChatSpec;
  let registered: Registration | undefined;
  test.beforeAll(async ({ browser }) => {
    fakeMailUp();
    registered = await namedBusiness();
    const { context } = await ownerAt(browser);
    await turnOnMissing(context, A, apps, turnedOn);
    await forgetAccounts(context);
    await connectAccount(context, CHAT_ACCOUNT);
    readMailboxes();
    if (open) await chatSettings(context, { account: CHAT_ACCOUNT });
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
      const { context } = await ownerAt(browser);
      try {
        await after?.(context);
      } finally {
        await forgetAccounts(context);
        await turnOffTurnedOn(context, A, turnedOn);
      }
      await closeWindows();
    } finally {
      await nameBack(registered);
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

/** The chat's settings saved through the API, as «Save» sends them. */
export async function chatSettings(context: BrowserContext, body: { account?: string; website_button?: boolean }): Promise<void> {
  const saved = await api(context, A, 'POST', '/chat/settings/update', body);
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
}

/** A customer's browser with no session, in Spanish, at a desk's size. */
export async function customerBrowser(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: DESK, locale: 'es-ES' });
  return { context, page: await context.newPage() };
}

/** The chat page opened in `page` (with `hash`, a personal link's), once it has its business. */
export async function openChat(page: Page, hash = ''): Promise<void> {
  await page.goto(`${CHAT_PAGE}${hash}`);
  await expect(page.getByTestId('chat-door-loading')).toHaveCount(0);
  await expect(page.getByTestId('chat-door-title')).toHaveText('Chat');
}

export const composerBox = (page: Page): Locator => shown(page).locator('[data-testid=support-chat-input] textarea');
export const sendButton = (page: Page): Locator => shown(page).getByTestId('support-chat-send');
export const draftFiles = (page: Page): Locator => shown(page).getByTestId('support-chat-draft-file');
export const sendFailed = (page: Page): Locator => shown(page).getByTestId('support-chat-send-failed');

/** The messages of the conversation by whoever wrote them: the customer's on the right, the business's on the left. */
export const messagesBy = (page: Page, author: 'customer' | 'agent'): Locator =>
  shown(page).locator(`[data-testid=support-chat-message][data-author=${author}]`);

/** Each of `parts` keeps at least 8 px from the sides and the bottom of the chat page's frame: nothing touches its edge. */
export async function expectRoomInFrame(page: Page, parts: Locator[]): Promise<void> {
  const frame = await shown(page).getByTestId('chat-column').locator('> *').first().boundingBox();
  for (const part of parts) {
    const box = await part.boundingBox();
    expect(frame && box, 'the frame and its part, laid out').toBeTruthy();
    const gaps = { left: box!.x - frame!.x, right: frame!.x + frame!.width - box!.x - box!.width, bottom: frame!.y + frame!.height - box!.y - box!.height };
    expect(Math.min(gaps.left, gaps.right, gaps.bottom), `${part}: ${JSON.stringify(gaps)} from the frame`).toBeGreaterThanOrEqual(8);
  }
}

/** The first step filled with `name` and `email` and «Start» pressed: the conversation, still empty. */
export async function startChat(page: Page, name: string, email: string): Promise<void> {
  await page.locator('[data-testid=chat-start-name] input').fill(name);
  await page.locator('[data-testid=chat-start-email] input').fill(email);
  await page.getByTestId('chat-start-begin').click();
  await expect(shown(page).getByTestId('support-chat-empty')).toContainText('¿En qué podemos ayudarte?');
}

/** `text` written in the box and sent: it is the customer's newest message. */
export async function sendText(page: Page, text: string): Promise<void> {
  await composerBox(page).fill(text);
  await sendButton(page).click();
  await expect(messagesBy(page, 'customer').last()).toContainText(text);
  await expect(composerBox(page)).toHaveValue('');
}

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

/** The key of the conversation this browser keeps for `a`, or `''`. */
export const keptKey = (page: Page): Promise<string> => page.evaluate(() => localStorage.getItem('chat.key.a') ?? '');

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

/** Runs `code` in a `manage.py shell` of `a`, trusting the fake mail servers as the stack's Hub does; what it printed. */
function inA(code: string): string {
  const env = { ...process.env, SSL_CERT_FILE: join(FAKE_MAIL.dir, 'ca-bundle.pem') };
  return execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], { cwd: HUB_DIR, encoding: 'utf8', env }).trim();
}

/** What the page's door has counted of this machine and of `a`, forgotten, as when its minutes have passed: every visit
 *  of the run comes from 127.0.0.1, one device, and a run starts more conversations than it may in an hour. */
export function forgetChatLimits(): void {
  inA(`
import hashlib, hmac
from django.conf import settings
from django.core.cache import cache
from base import throttle
device = hmac.new(settings.SECRET_KEY.encode(), b"127.0.0.1", hashlib.sha256).hexdigest()
counted = [f"chat:a:{device}:messages", f"chat:a:{device}:conversations", "chat:a:messages"]
for name in counted:
    cache.delete(throttle.KEY_PREFIX + name)
`);
}

/** The minute the website keeps the chat's answer for its button, over: the next visit asks the chat again. */
export function forgetWebsiteChatAnswer(): void {
  inA('from django.core.cache import cache\ncache.delete("website:chat:a")');
}

/** An email of a mailbox as a mail program shows its head. */
export interface MailboxEmail {
  from: string;
  replyTo: string;
  subject: string;
  messageId: string;
}

/** Every email in `folder` of `address` on the fake IMAP server, oldest first, read without marking any. */
export function mailboxEmails(address: string, folder = 'INBOX'): MailboxEmail[] {
  const code = `
import imaplib, json, ssl, sys
from email import message_from_bytes, policy
box = imaplib.IMAP4_SSL("127.0.0.1", ${FAKE_MAIL.imapPort}, ssl_context=ssl.create_default_context())
box.login(sys.argv[1], sys.argv[2])
box.select(sys.argv[3], readonly=True)
found = box.uid("SEARCH", None, "ALL")[1][0].split()
heads = [message_from_bytes(box.uid("FETCH", uid, "(RFC822.HEADER)")[1][0][1], policy=policy.default) for uid in found]
fields = {"from": "From", "replyTo": "Reply-To", "subject": "Subject", "messageId": "Message-ID"}
print(json.dumps([{key: str(head[name] or "") for key, name in fields.items()} for head in heads]))
`;
  const env = { ...process.env, SSL_CERT_FILE: join(FAKE_MAIL.dir, 'ca-bundle.pem') };
  const out = execFileSync('uv', ['run', 'python', '-c', code, address, FAKE_MAIL.password, folder], { cwd: HUB_DIR, encoding: 'utf8', env });
  return JSON.parse(out) as MailboxEmail[];
}

/** An email as its reader sees it: its heads decoded and the text of its plain part. */
export interface ReadEmail {
  from: string;
  to: string;
  subject: string;
  messageId: string;
  inReplyTo: string;
  text: string;
}

/** The email `raw`, as the fake SMTP server took it, read as a mail program reads it. */
export function readEmail(raw: string): ReadEmail {
  const code = `
import json, sys
from email import message_from_bytes, policy
mail = message_from_bytes(sys.stdin.buffer.read(), policy=policy.default)
heads = {"from": "From", "to": "To", "subject": "Subject", "messageId": "Message-ID", "inReplyTo": "In-Reply-To"}
body = mail.get_body(preferencelist=("plain",))
print(json.dumps({**{key: str(mail[name] or "") for key, name in heads.items()}, "text": body.get_content() if body else ""}))
`;
  return JSON.parse(execFileSync('uv', ['run', 'python', '-c', code], { cwd: HUB_DIR, encoding: 'utf8', input: raw })) as ReadEmail;
}

/** The Message-ID of the newest message of the conversation whose contact is `email`, written by `direction`. */
export function messageIdOf(email: string, direction: 'inbound' | 'outbound'): string {
  return psql(
    `select m.message_id from email_inbox_message m join email_inbox_conversation c on c.id = m.conversation_id ` +
      `where c.contact_address = '${email}' and m.direction = '${direction}' order by m.created_at desc limit 1`,
  );
}
