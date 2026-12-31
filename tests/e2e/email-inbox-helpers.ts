// The email inbox's specs: the run's fake mail servers and the business's accounts.
//
// The fake servers are the inbox's own (`uv run python -m apps.email_inbox.tests.fake_mail`), started before the run
// with `--state-dir $E2E_FAKE_MAIL_DIR` and a user per address the specs use (password `E2E_FAKE_MAIL_PASSWORD`), and
// the Hub of the stack started with `SSL_CERT_FILE=$E2E_FAKE_MAIL_DIR/ca-bundle.pem`, which makes it trust them as it
// trusts any server, and with `DJANGO_SETTINGS_MODULE=config.settings_e2e`, which lets it connect to this machine's
// address, where they listen (the Hub only connects to a public internet address). A mail dropped into
// `seed/<address>/<folder>/` arrives in that mailbox; what their SMTP server takes lands in `received/`. Started with
// `--microsoft-port $E2E_FAKE_MICROSOFT_PORT`, they serve the fake Microsoft too (`fake_microsoft_server.py`), whose
// addresses the Hub takes from `config.settings_e2e`.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Browser, type BrowserContext, expect, type Page, request, test } from '@playwright/test';

import { turnOffTurnedOn, turnOnMissing } from './app-commands';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { HUB_DIR } from './paths';
import { hubUserIdOf } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';
import { OUTBOUND_AT_ONCE } from './whatsapp-helpers';

const DIR = process.env.E2E_FAKE_MAIL_DIR ?? '/tmp/fake-mail';

export const FAKE_MAIL = {
  dir: DIR,
  host: '127.0.0.1',
  imapPort: Number(process.env.E2E_FAKE_IMAP_PORT ?? 1993),
  smtpPort: Number(process.env.E2E_FAKE_SMTP_PORT ?? 1465),
  password: process.env.E2E_FAKE_MAIL_PASSWORD ?? 'secreto',
  /** The servers of `address` on the fake servers, as Settings writes them by hand. */
  servers: (address: string) => ({
    imap_host: '127.0.0.1',
    imap_port: Number(process.env.E2E_FAKE_IMAP_PORT ?? 1993),
    imap_security: 'ssl',
    imap_username: address,
    smtp_host: '127.0.0.1',
    smtp_port: Number(process.env.E2E_FAKE_SMTP_PORT ?? 1465),
    smtp_security: 'ssl',
    smtp_username: address,
  }),
};

const MICROSOFT_PORT = Number(process.env.E2E_FAKE_MICROSOFT_PORT ?? 1444);

/** The fake Microsoft: its address, and what a spec tells it (`/_fake/…`): who signs in on its page, an email for a
 *  mailbox, every permission withdrawn, or what was sent. Its certificate is the fake mail servers' own. */
export const FAKE_MICROSOFT = {
  base: `https://127.0.0.1:${MICROSOFT_PORT}`,
  async tell(path: string, data?: object): Promise<unknown> {
    const fake = await request.newContext({ baseURL: FAKE_MICROSOFT.base, ignoreHTTPSErrors: true });
    try {
      const answer = data === undefined ? await fake.get(path) : await fake.post(path, { data });
      expect(answer.ok(), `${path} ${answer.status()}`).toBe(true);
      return answer.status() === 204 ? null : await answer.json();
    } finally {
      await fake.dispose();
    }
  },
};

/** The fake Microsoft is listening, or the run says how to start it. */
export function fakeMicrosoftUp(): void {
  const ready = existsSync(join(DIR, 'ready')) ? (JSON.parse(readFileSync(join(DIR, 'ready'), 'utf8')) as { microsoft?: number }) : {};
  expect(ready.microsoft, `the fake Microsoft is not listening on ${DIR}: start the fake mail servers with --microsoft-port ${MICROSOFT_PORT}`).toBe(
    MICROSOFT_PORT,
  );
}

/** The browser reaches the fake Microsoft's page through the spec: it never has to trust the fake's certificate. */
export async function throughTheFakeMicrosoft(context: BrowserContext): Promise<void> {
  const fake = await request.newContext({ ignoreHTTPSErrors: true });
  await context.route(`${FAKE_MICROSOFT.base}/**`, async (route) => {
    const answer = await fake.get(route.request().url(), { maxRedirects: 0 });
    await route.fulfill({ status: answer.status(), headers: answer.headers(), body: await answer.body() });
  });
}

/** The fake servers are listening, or the run says how to start them. */
export function fakeMailUp(): void {
  expect(
    existsSync(join(DIR, 'ready')),
    `the fake mail servers are not listening on ${DIR}: start them with ` +
      `uv run python -m apps.email_inbox.tests.fake_mail --state-dir ${DIR} --user <address>:<password>`,
  ).toBe(true);
}

/** The windows the specs open, closed after each test: an open one keeps its live stream, and with it a connection of
 *  the stack's Hub. */
const opened: BrowserContext[] = [];

/** The owner of `a`, signed in in Spanish at a desk's size on `next`. */
export async function ownerAt(browser: Browser, next = '/email_inbox/inbox'): Promise<{ context: BrowserContext; page: Page }> {
  const signed = await signedInSpanish(browser, { width: 1440, height: 900 }, next);
  opened.push(signed.context);
  await saveSessionForTheSweep(signed.context);
  return signed;
}

/** Closes every window `ownerAt` opened. */
export async function closeWindows(): Promise<void> {
  for (const context of opened.splice(0)) await context.close();
}

interface Account {
  id: string;
  address: string;
  status: string;
}

/** Every account of `a`, as Settings lists them. */
export async function emailAccounts(context: BrowserContext): Promise<Account[]> {
  const listed = await api<{ rows: Account[] }>(context, A, 'GET', '/email_inbox/accounts?settings=true');
  expect(listed.status, JSON.stringify(listed.data)).toBe(200);
  return listed.data.rows;
}

/** Disconnects every account of `a` (its copy in the Hub goes; the fake mailboxes stay). */
export async function forgetAccounts(context: BrowserContext): Promise<void> {
  for (const account of await emailAccounts(context)) {
    const gone = await api(context, A, 'POST', '/email_inbox/accounts/disconnect', { account_id: account.id });
    expect(gone.status, JSON.stringify(gone.data)).toBe(200);
  }
}

/** Connects `address` to the fake servers through the API, as Settings does, and gives its id. */
export async function connectAccount(context: BrowserContext, address: string): Promise<string> {
  const connected = await api<{ id: string }>(context, A, 'POST', '/email_inbox/accounts/connect', {
    address,
    password: FAKE_MAIL.password,
    ...FAKE_MAIL.servers(address),
  });
  expect(connected.status, JSON.stringify(connected.data)).toBe(200);
  return connected.data.id;
}

/** Writes the fake servers by hand in the «Advanced settings» of the window that connects an account. */
export async function writeServers(page: Page): Promise<void> {
  const field = (testid: string) => page.locator(`[data-testid=${testid}] input`);
  await field('email-inbox-imap-host').fill(FAKE_MAIL.host);
  await field('email-inbox-imap-port').fill(String(FAKE_MAIL.imapPort));
  await field('email-inbox-smtp-host').fill(FAKE_MAIL.host);
  await field('email-inbox-smtp-port').fill(String(FAKE_MAIL.smtpPort));
}

/** Drops `eml` into the `folder` of `address` on the fake IMAP server, as a new email of it. */
export function deliver(address: string, eml: string, folder = 'INBOX'): void {
  const box = join(DIR, 'seed', address, folder);
  mkdirSync(box, { recursive: true });
  writeFileSync(join(box, `${Date.now()}-${Math.random().toString(16).slice(2)}.eml`), eml);
}

/** The sizes the inbox's screens are captured at: a desk, a tablet and a phone. */
export const INBOX_SIZES = [
  { label: '1280', width: 1280, height: 860 },
  { label: '820', width: 820, height: 1180 },
  { label: '390', width: 390, height: 844 },
] as const;

/** The conversation open in the page, its composer, the composer's text and how its draft is doing. */
export const openedConversation = (page: Page) => shown(page).locator('[data-testid=email-inbox-conversation]');
export const replyComposer = (page: Page) => openedConversation(page).locator('[data-testid=email-inbox-composer]');
export const replyText = (page: Page) => replyComposer(page).locator('[data-testid=email-inbox-composer-text] textarea');
export const draftStatus = (page: Page) => replyComposer(page).locator('[data-testid=email-inbox-composer-status]');

/** A customer writes to `address` a new email, which the fake mailbox takes and the inbox reads. */
export async function customerWrites(address: string, mail: { from: string; subject: string; messageId: string; text: string }): Promise<void> {
  deliver(address, rawEmail({ ...mail, to: address }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the email' }).toBe(true);
  readMailboxes();
}

/** Each spec of the file owns the inbox with `address` connected and read, where a customer's email waits. */
export function inboxWithCustomerEmail(address: string, mail: { from: string; subject: string; messageId: string; text: string }): void {
  eachSpecOwnsTheInbox({ connect: address, read: true });
  test.beforeAll(() => customerWrites(address, mail));
}

/** Who sees the first account: the owner, and the employee too with `employee` (their person exists once they have
 *  entered), so a draft of theirs is the owner's to read, or not, so whatever they scheduled is left without them. */
export async function employeeSees(owner: BrowserContext, employee = true): Promise<void> {
  const [account] = await emailAccounts(owner);
  const people = [hubUserIdOf('owner@example.com'), ...(employee ? [hubUserIdOf(EMPLOYEE.email)] : [])];
  expect(people.every(Boolean), 'whoever sees it has entered the business').toBe(true);
  const set = await api(owner, A, 'POST', '/email_inbox/accounts/access', { account_id: account.id, people });
  expect(set.status, JSON.stringify(set.data)).toBe(200);
}

/** Opens the conversation of the contact called `name` from the list. */
export async function openContact(page: Page, name: string): Promise<void> {
  await shown(page).locator('[data-testid=email-inbox-contact]', { hasText: name }).first().click();
  await expect(openedConversation(page)).toBeVisible();
}

/** Writes `words` in the reply's composer, unfolding it first, and waits until its draft is kept. */
export async function writeReply(page: Page, words: string): Promise<void> {
  await expect(replyComposer(page)).toBeVisible();
  const invite = replyComposer(page).locator('[data-testid=email-inbox-composer-invite]');
  if (await invite.isVisible()) await invite.click();
  await replyText(page).fill(words);
  await expect(draftStatus(page)).toContainText('Borrador guardado', { timeout: 15_000 });
}

/** Opens «Write an email» and writes whom it goes to and its subject; its text is the spec's to write. */
export async function startNewEmail(page: Page, to: string, subject: string): Promise<void> {
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  // Playwright writes faster than the accounts load: «From» holds its account before anything is kept.
  const from = shown(page).locator('[data-testid=email-inbox-composer-from]');
  await expect.poll(() => from.evaluate((select) => (select as HTMLIonSelectElement).value)).toBeTruthy();
  const address = shown(page).locator('[data-testid=email-inbox-composer-to-input]');
  await address.fill(to);
  await address.press('Enter');
  await shown(page).locator('[data-testid=email-inbox-composer-subject] input').fill(subject);
}

/** Whether the fake IMAP server has taken every email dropped for it (it takes them within a second). */
export function allDelivered(): boolean {
  const seeds = join(DIR, 'seed');
  if (!existsSync(seeds)) return true;
  return readdirSync(seeds, { recursive: true }).every((name) => !String(name).endsWith('.eml'));
}

/** The emails the fake SMTP server has taken, oldest first, as they were sent. */
export function sentEmails(): string[] {
  const received = join(DIR, 'received');
  if (!existsSync(received)) return [];
  return readdirSync(received)
    .sort()
    .map((name) => readFileSync(join(received, name), 'utf8'));
}

/** The value of `header` in the raw email `raw` (its first line), or `''`. */
export function headerOf(raw: string, header: string): string {
  const head = raw.split(/\r?\n\r?\n/)[0] ?? '';
  return new RegExp(`^${header}:\\s*(.*)$`, 'im').exec(head)?.[1]?.trim() ?? '';
}

/** The worker's reading of the mailboxes, played by the spec (the e2e stack's worker runs no task): every account of
 *  `a` is due now, and the task reads them, each after its COMMIT, in that process (`OUTBOUND_AT_ONCE`). */
export function readMailboxes(): void {
  const code = `${OUTBOUND_AT_ONCE}
from django.utils import timezone
from apps.email_inbox.models import Account
from live.context import Scope, system_context
from live.operations import get
Account.objects.update(sync_due_at=timezone.now(), sync_claimed_until=None)
op = get("email_inbox.account.sync")
print(op(system_context(Scope("host", "a")), op.input.model_validate({})).model_dump_json())
`;
  inA(code);
}

/** The worker's task of every minute, played by the spec: the drafts sent whose screen was closed are due now, and
 *  leave (`email_inbox.draft.send_due`), each handed to its server after its COMMIT, in that process. */
export function sendDueDrafts(): string {
  const code = `${OUTBOUND_AT_ONCE}
from django.utils import timezone
from apps.email_inbox.models import Draft
from live.context import Scope, system_context
from live.operations import get
Draft.objects.filter(status="sending").update(send_at=timezone.now())
op = get("email_inbox.draft.send_due")
print(op(system_context(Scope("host", "a")), op.input.model_validate({})).model_dump_json())
`;
  return inA(code);
}

/** The worker's task of every minute once the scheduled emails' time has come: each is due now and leaves, or stays
 *  «Not sent» (`email_inbox.draft.send_due`), each handed to its server after its COMMIT, in that process. */
export function sendScheduledDue(): string {
  const code = `${OUTBOUND_AT_ONCE}
from django.utils import timezone
from apps.email_inbox.models import Draft
from live.context import Scope, system_context
from live.operations import get
Draft.objects.filter(status="scheduled").update(send_at=timezone.now())
op = get("email_inbox.draft.send_due")
print(op(system_context(Scope("host", "a")), op.input.model_validate({})).model_dump_json())
`;
  return inA(code);
}

/** What a reading of `address` leaves when its server refuses the password (`password_rejected`), or takes it again
 *  (`connected`): written as the reading writes it, without waiting for one. */
export function accountState(address: string, status: 'password_rejected' | 'connected'): void {
  inA(`from apps.email_inbox.models import Account
Account.objects.filter(address=${JSON.stringify(address)}).update(status=${JSON.stringify(status)})
print("ok")
`);
}

/** Runs `code` in a shell on `a`'s database, as the worker would: what is handed over after its COMMIT is done in that
 *  process, and the shell trusts the fake servers' certificate and address as the stack's Hub does. Gives what it
 *  printed last. */
function inA(code: string): string {
  const out = execFileSync('uv', ['run', 'python', 'manage.py', 'shell', '--hub', 'a', '-c', code], {
    cwd: HUB_DIR,
    encoding: 'utf8',
    env: { ...process.env, SSL_CERT_FILE: join(DIR, 'ca-bundle.pem'), DJANGO_SETTINGS_MODULE: 'config.settings_e2e' },
  });
  return out.trim().split('\n').at(-1) ?? '';
}

/** The worker's task `operation` on `a`, played by the spec: what it hands over after its COMMIT goes in that process. */
export function workerTaskOfA(operation: string): string {
  return inA(`${OUTBOUND_AT_ONCE}
from live.context import Scope, system_context
from live.operations import get
op = get("${operation}")
print(op(system_context(Scope("host", "a")), op.input.model_validate({})).model_dump_json())
`);
}

interface Mail {
  from: string;
  to: string;
  subject: string;
  text: string;
  messageId: string;
  inReplyTo?: string;
  headers?: Record<string, string>;
  /** A PDF attached to it, by its name. */
  pdf?: string;
}

/** A PDF of one page that says `text`, as a viewer draws it: its objects and the table of where each one starts. */
function onePagePdf(text: string): Buffer {
  const content = `BT /F1 24 Tf 72 720 Td (${text}) Tj ET`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  let pdf = '%PDF-1.4\n';
  const starts = objects.map((body, at) => {
    const start = pdf.length;
    pdf += `${at + 1} 0 obj\n${body}\nendobj\n`;
    return start;
  });
  const table = starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`).join('');
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

/** An email as a mail server keeps it, with a PDF attached when asked. */
export function rawEmail(mail: Mail): string {
  const head = [
    `From: ${mail.from}`,
    `To: ${mail.to}`,
    `Subject: ${mail.subject}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: <${mail.messageId}>`,
    ...(mail.inReplyTo ? [`In-Reply-To: <${mail.inReplyTo}>`, `References: <${mail.inReplyTo}>`] : []),
    ...Object.entries(mail.headers ?? {}).map(([name, value]) => `${name}: ${value}`),
    'MIME-Version: 1.0',
  ];
  if (!mail.pdf) return [...head, 'Content-Type: text/plain; charset=utf-8', '', mail.text, ''].join('\r\n');
  const pdf = onePagePdf('Justificante de la cita').toString('base64');
  return [
    ...head,
    'Content-Type: multipart/mixed; boundary="e2e-boundary"',
    '',
    '--e2e-boundary',
    'Content-Type: text/plain; charset=utf-8',
    '',
    mail.text,
    '--e2e-boundary',
    `Content-Type: application/pdf; name="${mail.pdf}"`,
    `Content-Disposition: attachment; filename="${mail.pdf}"`,
    'Content-Transfer-Encoding: base64',
    '',
    pdf,
    '--e2e-boundary--',
    '',
  ].join('\r\n');
}

/** A spec's own inbox: Customers and the inbox turned on (and off again after, if the spec turned them on), no account
 *  left from an earlier run, and `connect` connected before its tests, read once with `read` so its history is not new.
 *  `at` is the page the owner lands on. */
export function eachSpecOwnsTheInbox(options: { connect?: string; read?: boolean; at?: string } = {}): void {
  const turnedOn: string[] = [];
  test.afterEach(() => closeWindows());
  test.beforeAll(async ({ browser }) => {
    fakeMailUp();
    const { context } = await ownerAt(browser, options.at);
    await turnOnMissing(context, A, ['customer', 'email_inbox'], turnedOn);
    await forgetAccounts(context);
    if (options.connect) await connectAccount(context, options.connect);
    if (options.read) readMailboxes();
    await closeWindows();
  });
  test.afterAll(async ({ browser }) => {
    const { context } = await ownerAt(browser, options.at);
    await forgetAccounts(context);
    await turnOffTurnedOn(context, A, turnedOn);
    await closeWindows();
  });
}
