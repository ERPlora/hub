// flow: EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F24 EMAIL_INBOX-F25 EMAIL_INBOX-F26 EMAIL_INBOX-F27
// The email inbox's drafts and «Undo», in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts):
// a reply is kept by itself, survives a reload and goes on; the employee's draft is read by the owner, who takes it;
// sending says «Sent» with «Undo», which brings the text back and sends nothing; let go, it leaves through the account's
// SMTP server once; sent and left, the worker's task sends it; a reply on its way takes the composer's place, with
// «Undo» for its author and who sends it for the others, after a reload too; each draft opened from «Drafts» shows its
// own words; a new email refused says why and keeps what is written; «Drafts» lists the person's own. Each screen
// captured at 1280, 820 and 390, in Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { hostPage } from './login';
import { shown } from './page-on-view';
import { hubUserIdOf } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { openAssistant, pressAssistant } from './topbar';
import {
  allDelivered,
  deliver,
  eachSpecOwnsTheInbox,
  emailAccounts,
  ownerAt,
  rawEmail,
  readMailboxes,
  sendDueDrafts,
  sentEmails,
} from './email-inbox-helpers';

const ACCOUNT = 'citas@salon.example';
const SIZES = [
  { label: '1280', width: 1280, height: 860 },
  { label: '820', width: 820, height: 1180 },
  { label: '390', width: 390, height: 844 },
] as const;
const RUN = Date.now();
const LUCIA = `Lucía Ferrer <lucia.${RUN}@cliente.example>`;
const SUBJECT = `Cena de empresa ${RUN}`;

const contact = (page: Page, name: string) => shown(page).locator('[data-testid=email-inbox-contact]', { hasText: name }).first();
const opened = (page: Page) => shown(page).locator('[data-testid=email-inbox-conversation]');
const composer = (page: Page) => opened(page).locator('[data-testid=email-inbox-composer]');
const text = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-text] textarea');
const status = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-status]');
const sending = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-sending]');
const sentNotice = (page: Page) => page.getByTestId('toast').filter({ hasText: 'Enviado' }).first();

eachSpecOwnsTheInbox({ connect: ACCOUNT, read: true });

test.beforeAll(async () => {
  deliver(ACCOUNT, rawEmail({ from: LUCIA, to: ACCOUNT, subject: SUBJECT, messageId: `lucia-${RUN}@cliente.example`, text: '¿Tenéis sitio para 12 el sábado?' }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the email' }).toBe(true);
  readMailboxes();
});

/** The employee sees the account too (their person exists once they have entered), so a draft of theirs is the
 *  owner's to read. */
async function employeeSees(owner: BrowserContext): Promise<void> {
  const [account] = await emailAccounts(owner);
  const people = [hubUserIdOf('owner@example.com'), hubUserIdOf(EMPLOYEE.email)];
  expect(people.every(Boolean), 'both have entered the business').toBe(true);
  const set = await api(owner, A, 'POST', '/email_inbox/accounts/access', { account_id: account.id, people });
  expect(set.status, JSON.stringify(set.data)).toBe(200);
}

async function openLucia(page: Page): Promise<void> {
  await contact(page, 'Lucía').click();
  await expect(opened(page)).toBeVisible();
}

async function writeReply(page: Page, words: string): Promise<void> {
  await expect(composer(page)).toBeVisible();
  const invite = composer(page).locator('[data-testid=email-inbox-composer-invite]');
  if (await invite.isVisible()) await invite.click();
  await text(page).fill(words);
  await expect(status(page)).toContainText('Borrador guardado', { timeout: 15_000 });
}

async function conversationId(context: BrowserContext): Promise<string> {
  const listed = await api<{ rows: { id: string; subject: string }[] }>(context, A, 'GET', `/email_inbox/conversations?search=${RUN}`);
  return listed.data.rows[0].id;
}

test('a reply is kept by itself, survives a reload and goes on where it was', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openLucia(page);
  await writeReply(page, 'Hola, Lucía:\n\nEl sábado tenemos sitio para 12.');
  await page.reload();
  await expect(text(page)).toHaveValue('Hola, Lucía:\n\nEl sábado tenemos sitio para 12.', { timeout: 15_000 });
  const inSight = async () => {
    await composer(page).scrollIntoViewIfNeeded();
    await expect(status(page)).toContainText('Borrador guardado');
  };
  await capturedAtSizes(page, 'email-inbox-draft-own', SIZES, inSight);
  await page.emulateMedia({ colorScheme: 'dark' });
  await capturedAtSizes(page, 'email-inbox-draft-own-dark', [SIZES[0]], inSight);
  await page.emulateMedia({ colorScheme: 'light' });
  for (const size of [SIZES[0], SIZES[1]]) {
    await page.setViewportSize({ width: size.width, height: size.height });
    const panel = await openAssistant(page);
    await expect(panel).toHaveAttribute('data-open', 'true');
    await expect(text(page), 'the assistant closes nothing').toHaveValue(/sitio para 12/);
    await capturedAtSizes(page, 'email-inbox-draft-assistant', [size], inSight);
    await pressAssistant(page);
    await expect(panel).not.toHaveAttribute('data-open', 'true');
  }
  // «Drafts» lists it, and a tap opens its conversation with it.
  await page.setViewportSize({ width: 1280, height: 860 });
  await opened(page).locator('[data-testid=email-inbox-conversation-close]').click();
  await shown(page).locator('[data-testid=email-inbox-drafts-folder]').click();
  await expect(page).toHaveURL(/[?&]folder=drafts/);
  const row = shown(page).locator('[data-testid=email-inbox-draft-subject]', { hasText: SUBJECT });
  await capturedAtSizes(page, 'email-inbox-drafts', SIZES, async (size) => {
    if (size.width <= 640) await expect(shown(page).locator('[data-testid=email-inbox-account-select]')).toBeVisible();
    await expect(row).toBeVisible();
  });
  await row.click();
  await expect(text(page)).toHaveValue(/sitio para 12/);
});

test('somebody else’s draft is read, not written over, and taken', async ({ browser }) => {
  const employee = await hostPage(browser, A, { next: '/email_inbox/inbox', credentials: EMPLOYEE });
  const owner = await ownerAt(browser);
  await employeeSees(owner.context);
  const id = await conversationId(owner.context);
  // The owner's own drafts go first: one reply is written in a conversation at a time.
  const mine = await api<{ rows: { id: string }[] }>(owner.context, A, 'GET', '/email_inbox/drafts');
  for (const row of mine.data.rows) await api(owner.context, A, 'POST', '/email_inbox/drafts/discard', { id: row.id });
  const saved = await api<{ id: string }>(employee.context, A, 'POST', '/email_inbox/drafts/save', {
    send_key: crypto.randomUUID(),
    conversation_id: id,
    to: [{ address: `lucia.${RUN}@cliente.example`, name: 'Lucía Ferrer' }],
    text: 'Te lo confirmo esta tarde.',
    version: 0,
  });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  await openLucia(owner.page);
  const line = composer(owner.page).locator('[data-testid=email-inbox-composer-draft-line]');
  await expect(line).toContainText('está escribiendo una respuesta', { timeout: 15_000 });
  await expect(text(owner.page)).toHaveValue('Te lo confirmo esta tarde.');
  await expect(text(owner.page)).toHaveAttribute('readonly', '');
  await capturedAtSizes(owner.page, 'email-inbox-draft-other', SIZES, async () => {
    await line.scrollIntoViewIfNeeded();
    await expect(line).toBeVisible();
  });
  await line.locator('[data-testid=email-inbox-composer-draft-line-take]').click();
  await expect(line).toBeHidden();
  await text(owner.page).fill('Te lo confirmo esta tarde. Un saludo.');
  await expect(status(owner.page)).toContainText('Borrador guardado', { timeout: 15_000 });
  await employee.context.close();
});

test('«Undo» brings the reply back and nothing leaves; let go, it leaves once', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openLucia(page);
  await writeReply(page, 'Os esperamos el sábado a las 21:00.');
  const before = sentEmails().length;
  await composer(page).locator('[data-testid=email-inbox-composer-send]').click();
  await expect(sending(page)).toContainText('Enviando…');
  await sentNotice(page).getByRole('button', { name: 'Deshacer' }).click();
  await expect(text(page)).toHaveValue('Os esperamos el sábado a las 21:00.', { timeout: 15_000 });
  await page.waitForTimeout(12_000);
  expect(sentEmails().length, 'nothing left once undone').toBe(before);

  await composer(page).locator('[data-testid=email-inbox-composer-send]').click();
  // Captured while «Undo» is offered; the email leaves when it ends.
  await capturedAtSizes(page, 'email-inbox-sent-undo', SIZES, () => expect(sentNotice(page).getByRole('button', { name: 'Deshacer' })).toBeVisible());
  const sent = opened(page).locator('[data-testid=email-inbox-message-state]').last();
  await expect(sent).toContainText('Enviado', { timeout: 30_000 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it once' }).toBe(before + 1);
});

test('sent and left at once, the worker’s task sends it', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  await openLucia(page);
  await writeReply(page, 'Os mando la carta de grupos.');
  const before = sentEmails().length;
  await composer(page).locator('[data-testid=email-inbox-composer-send]').click();
  await expect(sentNotice(page)).toBeVisible();
  await context.close();
  expect(JSON.parse(sendDueDrafts())).toEqual({ emails: 1 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it' }).toBe(before + 1);
});

test('a reply on its way takes the composer’s place: «Undo» for its author, who sends it for the others', async ({ browser }) => {
  const employee = await hostPage(browser, A, { next: '/email_inbox/inbox', credentials: EMPLOYEE });
  const owner = await ownerAt(browser);
  await employeeSees(owner.context);
  await openLucia(owner.page);
  await writeReply(owner.page, 'Reservado: 12 personas el sábado.');
  const before = sentEmails().length;
  await composer(owner.page).locator('[data-testid=email-inbox-composer-send]').click();
  await expect(sending(owner.page)).toContainText('Enviando…');
  // A reload takes the page's own countdown with it: the reply stays on its way, and the conversation still says so.
  await owner.page.reload();
  const mine = sending(owner.page);
  await expect(mine).toContainText('Enviando…', { timeout: 15_000 });
  const undoInSight = async () => {
    await mine.scrollIntoViewIfNeeded();
    await expect(mine.locator('[data-testid=email-inbox-composer-sending-undo]')).toBeVisible();
  };
  await capturedAtSizes(owner.page, 'email-inbox-reply-sending', SIZES, undoInSight);
  await owner.page.emulateMedia({ colorScheme: 'dark' });
  await capturedAtSizes(owner.page, 'email-inbox-reply-sending-dark', [SIZES[0]], undoInSight);
  await owner.page.emulateMedia({ colorScheme: 'light' });
  // The others read it in Spanish too, like the rest of the captures.
  await employee.context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await employee.page.reload();
  await expect(employee.page.locator('html')).toHaveAttribute('lang', /^es/);
  await openLucia(employee.page);
  const theirs = sending(employee.page);
  await expect(theirs).toContainText('está enviando una respuesta', { timeout: 15_000 });
  await expect(theirs.locator('[data-testid=email-inbox-composer-sending-undo]')).toHaveCount(0);
  await capturedAtSizes(employee.page, 'email-inbox-reply-sending-other', SIZES, async () => {
    await theirs.scrollIntoViewIfNeeded();
    await expect(theirs).toBeVisible();
  });
  await owner.page.setViewportSize({ width: 1280, height: 860 });
  await mine.locator('[data-testid=email-inbox-composer-sending-undo]').click();
  await expect(text(owner.page)).toHaveValue('Reservado: 12 personas el sábado.', { timeout: 15_000 });
  await expect(theirs, 'the others see it is a draft again').toBeHidden({ timeout: 15_000 });
  expect(sentEmails().length, 'nothing left once undone').toBe(before);
  const left = await api<{ rows: { id: string }[] }>(owner.context, A, 'GET', '/email_inbox/drafts');
  for (const row of left.data.rows) await api(owner.context, A, 'POST', '/email_inbox/drafts/discard', { id: row.id });
  await employee.context.close();
});

test('each new email opened from «Drafts» shows its own words, one after another', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  const [account] = await emailAccounts(context);
  const subjects = [`Pedido de naranjas ${RUN}`, `Pedido de limones ${RUN}`];
  for (const subject of subjects) {
    const saved = await api(context, A, 'POST', '/email_inbox/drafts/save', {
      send_key: crypto.randomUUID(),
      account_id: account.id,
      to: [{ address: `proveedor.${RUN}@frutas.example`, name: '' }],
      subject,
      text: `${subject}: dos cajas.`,
      version: 0,
    });
    expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  }
  await shown(page).locator('[data-testid=email-inbox-drafts-folder]').click();
  const subjectField = shown(page).locator('[data-testid=email-inbox-compose] [data-testid=email-inbox-composer-subject] input');
  for (const subject of subjects) {
    await shown(page).locator('[data-testid=email-inbox-draft-subject]', { hasText: subject }).click();
    await expect(subjectField).toHaveValue(subject, { timeout: 15_000 });
  }
  const left = await api<{ rows: { id: string }[] }>(context, A, 'GET', '/email_inbox/drafts');
  for (const row of left.data.rows) await api(context, A, 'POST', '/email_inbox/drafts/discard', { id: row.id });
});

test('a new email refused says why and keeps what is written', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  const written = shown(page).locator('[data-testid=email-inbox-compose]');
  await written.locator('[data-testid=email-inbox-composer-to-input]').fill(`proveedor.${RUN}@frutas.example`);
  await written.locator('[data-testid=email-inbox-composer-to-input]').press('Enter');
  await written.locator('[data-testid=email-inbox-composer-text] textarea').fill('Dos cajas de naranjas.');
  await capturedAtSizes(page, 'email-inbox-compose-new', SIZES, () => expect(written.locator('[data-testid=email-inbox-composer-send]')).toBeEnabled());
  await written.locator('[data-testid=email-inbox-composer-send]').click();
  const why = written.locator('[data-testid=email-inbox-composer-error]');
  await expect(why).toContainText('No se pudo enviar. Lo escrito sigue aquí.');
  await expect(why).toContainText('Escribe el asunto.');
  await expect(written.locator('[data-testid=email-inbox-composer-text] textarea')).toHaveValue('Dos cajas de naranjas.');
});
