// flow: EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F34
// The composer of a new email, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts): an
// address pasted as «Name <address>» from a mail program, in To and in Bcc, is one chip with its name, and the email
// leaves to it with that name; a named list pasted one per line is one chip per address, and the email leaves to all of
// them. Captured at 1280, 820 and 390, in Spanish.
import { expect, type Locator, type Page, test } from '@playwright/test';

import { shown } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { eachSpecOwnsTheInbox, headerOf, INBOX_SIZES as SIZES, ownerAt, sendDueDrafts, sentEmails } from './email-inbox-helpers';
import { A } from './stack';

const RUN = Date.now();
const ANA = `ana.lopez.${RUN}@cliente.example`;
const LUCIA = `lucia.${RUN}@cliente.example`;
const NUNO = `nuno.${RUN}@cliente.example`;
const PEPE = `pepe.${RUN}@cliente.example`;

eachSpecOwnsTheInbox({ connect: 'info@salon.example' });

/** A header as the other side's mail program shows it: its words in UTF-8 (`=?utf-8?q?…?=`, `=?utf-8?b?…?=`) read. */
function readable(header: string): string {
  return header.replace(/=\?utf-8\?([qb])\?([^?]*)\?=/gi, (_, kind: string, text: string) => {
    if (kind.toLowerCase() === 'b') return Buffer.from(text, 'base64').toString('utf8');
    const bytes = text.replace(/_/g, ' ').replace(/=([0-9a-f]{2})/gi, (__, hex: string) => String.fromCharCode(parseInt(hex, 16)));
    return Buffer.from(bytes, 'latin1').toString('utf8');
  });
}

/** The raw email with each header on one line: a long one comes folded over several. */
function unfolded(raw: string): string {
  return raw.replace(/\r?\n[ \t]+/g, ' ');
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

test('a named list pasted in To, one address per line, is one chip each, and the email leaves to all of them', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  const written = await newEmail(page);
  const list = `Lucía Ferrer <${LUCIA}>\nNuño Peña <${NUNO}>\nPepe Gil <${PEPE}>`;
  await page.evaluate((text) => navigator.clipboard.writeText(text), list);
  await written.locator('[data-testid=email-inbox-composer-to-input]').focus();
  await page.keyboard.press('ControlOrMeta+V');
  await expect(written.locator('[data-testid^=email-inbox-composer-to-chip-][data-testid$=-name]')).toHaveText(['Lucía Ferrer', 'Nuño Peña', 'Pepe Gil']);
  await expect(written.locator('[data-testid=email-inbox-composer-to-chip-2-name]')).toHaveAttribute('title', PEPE);
  await written.locator('[data-testid=email-inbox-composer-subject] input').fill(`Horario ${RUN}`);
  await written.locator('[data-testid=email-inbox-composer-text] textarea').fill('Os mando el horario.');
  await capturedAtSizes(page, 'email-inbox-pasted-list', SIZES, () => expect(written.locator('[data-testid=email-inbox-composer-to-chip-2]')).toBeVisible());
  const before = sentEmails().length;
  await written.locator('[data-testid=email-inbox-composer-send]').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'Enviado' }).first()).toBeVisible();
  await context.close();
  expect(JSON.parse(sendDueDrafts())).toEqual({ emails: 1 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it' }).toBe(before + 1);
  const raw = unfolded(sentEmails().at(-1) ?? '');
  expect(readable(headerOf(raw, 'To'))).toBe(`Lucía Ferrer <${LUCIA}>, Nuño Peña <${NUNO}>, Pepe Gil <${PEPE}>`);
});
