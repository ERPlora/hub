// The email inbox's specs: the run's fake mail servers and the business's accounts.
//
// The fake servers are the inbox's own (`uv run python -m apps.email_inbox.tests.fake_mail`), started before the run
// with `--state-dir $E2E_FAKE_MAIL_DIR` and a user per address the specs use (password `E2E_FAKE_MAIL_PASSWORD`), and
// the Hub of the stack started with `SSL_CERT_FILE=$E2E_FAKE_MAIL_DIR/ca-bundle.pem`, which makes it trust them as it
// trusts any server. A mail dropped into `seed/<address>/<folder>/` arrives in that mailbox; what their SMTP server
// takes lands in `received/`.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { type BrowserContext, expect } from '@playwright/test';

import { A, api } from './helpers';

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

/** The fake servers are listening, or the run says how to start them. */
export function fakeMailUp(): void {
  expect(
    existsSync(join(DIR, 'ready')),
    `the fake mail servers are not listening on ${DIR}: start them with ` +
      `uv run python -m apps.email_inbox.tests.fake_mail --state-dir ${DIR} --user <address>:<password>`,
  ).toBe(true);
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

/** Drops `eml` into the `folder` of `address` on the fake IMAP server, as a new email of it. */
export function deliver(address: string, eml: string, folder = 'INBOX'): void {
  const box = join(DIR, 'seed', address, folder);
  mkdirSync(box, { recursive: true });
  writeFileSync(join(box, `${Date.now()}-${Math.random().toString(16).slice(2)}.eml`), eml);
}

/** How many emails the fake SMTP server has taken so far. */
export function sentCount(): number {
  const received = join(DIR, 'received');
  return existsSync(received) ? readdirSync(received).length : 0;
}
