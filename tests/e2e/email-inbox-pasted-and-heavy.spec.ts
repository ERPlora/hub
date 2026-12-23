// flow: EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F34
// The composer of a new email, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts): an
// address pasted as «Name <address>» from a mail program, in To and in Bcc, is one chip with its name, and the email
// leaves to it with that name; files over 25 MB together are refused with that limit and never sent. Each screen
// captured at 1280, 820 and 390, in Spanish.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, type Locator, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { eachSpecOwnsTheInbox, headerOf, INBOX_SIZES as SIZES, ownerAt, sendDueDrafts, sentEmails } from './email-inbox-helpers';

const RUN = Date.now();
const ANA = `ana.lopez.${RUN}@cliente.example`;
const LUCIA = `lucia.${RUN}@cliente.example`;

eachSpecOwnsTheInbox({ connect: 'info@salon.example' });

/** A header as the other side's mail program shows it: its words in UTF-8 (`=?utf-8?q?…?=`, `=?utf-8?b?…?=`) read. */
function readable(header: string): string {
  return header.replace(/=\?utf-8\?([qb])\?([^?]*)\?=/gi, (_, kind: string, text: string) => {
    if (kind.toLowerCase() === 'b') return Buffer.from(text, 'base64').toString('utf8');
    const bytes = text.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (__, hex: string) => String.fromCharCode(parseInt(hex, 16)));
    return Buffer.from(bytes, 'latin1').toString('utf8');
  });
}

/** A new email's composer, once «From» holds its account: Playwright writes faster than the accounts load. */
async function newEmail(page: Page): Promise<Locator> {
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  const written = shown(page).locator('[data-testid=email-inbox-compose]');
  const from = written.locator('[data-testid=email-inbox-composer-from]');
  await expect.poll(() => from.evaluate((select) => (select as HTMLIonSelectElement).value)).toBeTruthy();
  return written;
}

test('an address pasted as «Name <address>» is one chip with its name, and the email leaves to it', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  const written = await newEmail(page);
  const to = written.locator('[data-testid=email-inbox-composer-to-input]');
  await to.fill(`Ana López <${ANA}>`);
  await to.press('Enter');
  await written.locator('[data-testid=email-inbox-composer-bcc-toggle]').click();
  await written.locator('[data-testid=email-inbox-composer-bcc-chips-input]').fill(`"Ferrer, Lucía" <${LUCIA}>,`);
  await expect(written.locator('[data-testid^=email-inbox-composer-to-chip-][data-testid$=-name]')).toHaveText(['Ana López']);
  await expect(written.locator('[data-testid=email-inbox-composer-to-chip-0-name]')).toHaveAttribute('title', ANA);
  await expect(written.locator('[data-testid^=email-inbox-composer-bcc-chips-chip-][data-testid$=-name]')).toHaveText(['Ferrer, Lucía']);
  await written.locator('[data-testid=email-inbox-composer-subject] input').fill(`Presupuesto ${RUN}`);
  await written.locator('[data-testid=email-inbox-composer-text] textarea').fill('Os mando el presupuesto.');
  await capturedAtSizes(page, 'email-inbox-pasted-name', SIZES, () => expect(written.locator('[data-testid=email-inbox-composer-to-chip-0]')).toBeVisible());
  const before = sentEmails().length;
  await written.locator('[data-testid=email-inbox-composer-send]').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Enviado' }).first()).toBeVisible();
  // Left at once, the worker's task sends it, in that process: what is checked is what the other side receives.
  await context.close();
  expect(JSON.parse(sendDueDrafts())).toEqual({ emails: 1 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it' }).toBe(before + 1);
  const raw = sentEmails().at(-1) ?? '';
  expect(readable(headerOf(raw, 'To'))).toBe(`Ana López <${ANA}>`);
  expect(headerOf(raw, 'Bcc'), 'Bcc never travels in the headers').toBe('');
});

test('files over 25 MB together are refused with that limit and never sent', async ({ browser }) => {
  test.setTimeout(300_000);
  // On disk: the browser opens it there, while a buffer this heavy would travel to it whole.
  const folder = mkdtempSync(join(tmpdir(), 'email-inbox-heavy-'));
  const heavy = join(folder, 'catalogo-26mb.pdf');
  writeFileSync(heavy, Buffer.alloc(27_298_820, '%PDF-1.4\n'));
  const { context, page } = await ownerAt(browser);
  // The weight of each save's request: the draft's words may be kept, its files never travel.
  const saves: number[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('/api/email_inbox/drafts/save')) saves.push(request.postDataBuffer()?.length ?? 0);
  });
  try {
    const written = await newEmail(page);
    const to = written.locator('[data-testid=email-inbox-composer-to-input]');
    await to.fill(ANA);
    await to.press('Enter');
    await written.locator('[data-testid=email-inbox-composer-subject] input').fill(`Catálogo ${RUN}`);
    await written.locator('[data-testid=email-inbox-composer-attach-input]').setInputFiles(heavy);
    await expect(written.locator('[data-testid=email-inbox-composer-status]')).toContainText('No se pudo guardar el borrador', { timeout: 15_000 });
    await written.locator('[data-testid=email-inbox-composer-send]').click();
    const why = written.locator('[data-testid=email-inbox-composer-error]');
    await expect(why).toContainText('Los adjuntos pueden pesar como mucho 25 MB.');
    await expect(why).not.toContainText('34 MB');
    await capturedAtSizes(page, 'email-inbox-heavy-files', SIZES, async () => {
      await why.scrollIntoViewIfNeeded();
      await expect(why).toBeVisible();
    });
    expect(saves.filter((bytes) => bytes > 1024 * 1024), 'the files were never sent').toEqual([]);
  } finally {
    rmSync(folder, { recursive: true, force: true });
    const left = await api<{ rows: { id: string }[] }>(context, A, 'GET', '/email_inbox/drafts');
    for (const row of left.data.rows) await api(context, A, 'POST', '/email_inbox/drafts/discard', { id: row.id });
  }
});
