// flow: EMAIL_INBOX-F05 EMAIL_INBOX-F06 EMAIL_INBOX-F07 EMAIL_INBOX-F09 EMAIL_INBOX-F10 EMAIL_INBOX-F12 EMAIL_INBOX-F14
// flow: EMAIL_INBOX-F11
// The email that arrives, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts), with the
// worker's reading of the mailboxes played by the spec: a customer's email with a PDF lands in «Important», unread,
// and a newsletter (List-Unsubscribe) in «Other», which is moved to «Important» this once; the conversation opens with
// its text and its quoted part folded, and its PDF opens in a new tab; a reply leaves through the account's SMTP server
// in the same thread (In-Reply-To, one «Re:», no Auto-Submitted); a reply sent from another mail program, read from
// «Sent», says so; a conversation the business's chat started shows its «Chat» mark beside the whole name of its
// visitor; and an owner who sees no account reads «You have no access to any email account.» with «Go to
// Settings». Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { psql } from './psql';
import {
  allDelivered,
  chatMessage,
  deliver,
  eachSpecOwnsTheInbox,
  headerOf,
  ownerAt,
  rawEmail,
  readMailboxes,
  sentEmails,
} from './email-inbox-helpers';
import { capturedAtSizes } from './service-helpers';

test.describe.configure({ mode: 'serial' });

const ACCOUNT = 'citas@salon.example';
const CARMEN = 'Carmen Ruiz <carmen@correo.example>';
const SUBJECT = 'Cambiar mi cita del viernes';
const CARMEN_ID = `cita-${Date.now()}@correo.example`;

const conversation = (page: Page) => shown(page).locator('[data-testid=email-inbox-conversation]');
const contact = (page: Page, name: string) => shown(page).locator('[data-testid=email-inbox-contact]:visible', { hasText: name }).first();

eachSpecOwnsTheInbox({ connect: ACCOUNT, read: true });

test('a customer’s email lands in «Important» and a newsletter in «Other», which moves to «Important» this once', async ({ browser }) => {
  deliver(ACCOUNT, rawEmail({
    from: CARMEN,
    to: ACCOUNT,
    subject: SUBJECT,
    messageId: CARMEN_ID,
    text: 'Hola:\n\n¿Podría pasar la cita del viernes al sábado por la mañana?\n\nEl jue, 3 dic 2026 a las 10:00, Salón Aurora <citas@salon.example> escribió:\n> Te esperamos el viernes a las 17:00.',
    pdf: 'justificante.pdf',
  }));
  deliver(ACCOUNT, rawEmail({
    from: 'Cosmética Brío <news@cosmetica.example>',
    to: ACCOUNT,
    subject: 'Novedades de invierno',
    messageId: `news-${Date.now()}@cosmetica.example`,
    text: '20 % en tintes este mes.',
    headers: { 'List-Unsubscribe': '<mailto:baja@cosmetica.example>' },
  }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took both emails' }).toBe(true);
  readMailboxes();
  const { page } = await ownerAt(browser);
  await expect(contact(page, 'Carmen')).toBeVisible();
  await expect(contact(page, 'Carmen')).toHaveClass(/ei-contact--unread/);
  await capturedAtSizes(page, 'email-inbox-inbox', FLOW_VIEWPORTS, () => expect(contact(page, 'Carmen')).toBeVisible());

  await shown(page).locator('[data-testid=email-inbox-view-other]').click();
  await expect(contact(page, 'Cosmética')).toBeVisible();
  await capturedAtSizes(page, 'email-inbox-inbox-other', FLOW_VIEWPORTS, () => expect(contact(page, 'Cosmética')).toBeVisible());
  await contact(page, 'Cosmética').click();
  const opened = conversation(page);
  await opened.locator('[data-testid=email-inbox-move]').click();
  await expect(page.locator('[data-testid=email-inbox-move-heading]')).toHaveText('Mover a Importantes');
  await page.locator('[data-testid=email-inbox-move-once]').click();
  await expect(page.locator('[data-testid=email-inbox-move-heading]')).toBeHidden();
  await opened.locator('[data-testid=email-inbox-conversation-close]').click();
  await shown(page).locator('[data-testid=email-inbox-view-important]').click();
  await expect(contact(page, 'Cosmética')).toBeVisible();
});

test('the conversation opens with its quoted text folded, and its PDF opens in a new tab', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  await contact(page, 'Carmen').click();
  const opened = conversation(page);
  await expect(opened.locator('[data-testid=email-inbox-text]')).toContainText('sábado por la mañana');
  const folded = opened.locator('details.ei-body__fold');
  await expect(folded.locator('summary')).toHaveText('Ver texto citado');
  await expect(folded).not.toHaveAttribute('open', '');
  await capturedAtSizes(page, 'email-inbox-conversation', FLOW_VIEWPORTS, () => expect(opened.locator('[data-testid=email-inbox-thread]')).toBeVisible());

  const tab = context.waitForEvent('page');
  await opened.locator('[data-testid^=email-inbox-file-]', { hasText: 'justificante.pdf' }).click();
  const pdf = await tab;
  await expect.poll(() => pdf.url(), { message: 'the PDF brought from the mailbox, in its tab' }).toMatch(/^blob:/);
});

test('a reply leaves through the account in the same thread, with one «Re:» and not marked automatic', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  const before = sentEmails().length;
  await contact(page, 'Carmen').click();
  const opened = conversation(page);
  await opened.locator('[data-testid=email-inbox-composer-invite]').click();
  await opened.locator('[data-testid=email-inbox-composer-text] textarea').fill('Te cambio al sábado a las 10.');
  await capturedAtSizes(page, 'email-inbox-reply', FLOW_VIEWPORTS, () => expect(opened.locator('[data-testid=email-inbox-composer-send]')).toBeVisible());
  await opened.locator('[data-testid=email-inbox-composer-send]').click();
  await expect(opened.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took the reply' }).toBeGreaterThan(before);
  const reply = sentEmails().at(-1)!;
  expect(headerOf(reply, 'In-Reply-To')).toBe(`<${CARMEN_ID}>`);
  expect(headerOf(reply, 'Subject')).toBe(`Re: ${SUBJECT}`);
  expect(headerOf(reply, 'Auto-Submitted')).toBe('');
  expect(headerOf(reply, 'From')).toContain(ACCOUNT);
});

test('a reply sent from another mail program, read from «Sent», says so in the thread', async ({ browser }) => {
  deliver(ACCOUNT, rawEmail({
    from: `Salón Aurora <${ACCOUNT}>`,
    to: CARMEN,
    subject: `Re: ${SUBJECT}`,
    messageId: `otro-${Date.now()}@salon.example`,
    inReplyTo: CARMEN_ID,
    text: 'Y si prefieres, también tenemos el domingo.',
  }), 'Sent');
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the reply' }).toBe(true);
  readMailboxes();
  const { page } = await ownerAt(browser);
  await contact(page, 'Carmen').click();
  const opened = conversation(page);
  const origin = opened.locator('[data-testid=email-inbox-message-origin]', { hasText: 'Desde otro programa' });
  await expect(origin).toBeVisible({ timeout: 30_000 });
  await capturedAtSizes(page, 'email-inbox-other-program', FLOW_VIEWPORTS, () => expect(origin).toBeVisible());
});

test('a conversation of the business’s chat shows its «Chat» mark beside the whole name of its visitor', async ({ browser }) => {
  chatMessage(ACCOUNT, {
    name: 'Rosa Pérez Gil',
    address: `rosa.${Date.now()}@correo.example`,
    subject: 'Hora para un tinte',
    text: '¿Tenéis hora el jueves por la tarde?',
  });
  const { page } = await ownerAt(browser);
  const rosa = contact(page, 'Rosa Pérez Gil');
  await expect(rosa.locator('[data-testid=email-inbox-chat-mark]')).toHaveText('Chat');
  const cut = (row: typeof rosa) =>
    row.locator('.ei-contact__name').evaluate((name) => name.scrollWidth > name.clientWidth);
  expect(await cut(rosa), 'the visitor’s name, whole beside its mark at a desk').toBe(false);
  await capturedAtSizes(page, 'email-inbox-chat-row', FLOW_VIEWPORTS, async () => {
    await expect(contact(page, 'Rosa Pérez Gil').locator('[data-testid=email-inbox-chat-mark]')).toBeVisible();
  });
});

test('an owner who sees no account reads that, with «Go to Settings»', async ({ browser }) => {
  psql('delete from email_inbox_accountaccess');
  const { page } = await ownerAt(browser);
  const none = shown(page).locator('[data-testid=email-inbox-no-access]');
  await capturedAtSizes(page, 'email-inbox-no-access', FLOW_VIEWPORTS, () => expect(none).toContainText('No tienes acceso a ninguna cuenta de correo.'));
  await none.locator('[data-testid=email-inbox-no-access-settings]').click();
  await expect(page).toHaveURL(/\/email_inbox\/settings/);
});
