// flow: EMAIL_INBOX-F12 EMAIL_INBOX-F13 EMAIL_INBOX-F24 EMAIL_INBOX-F25 EMAIL_INBOX-F26 EMAIL_INBOX-F27 EMAIL_INBOX-F34
// The email inbox's drafts and «Undo», in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts):
// a reply is kept by itself, survives a reload and goes on; the employee's draft is read by the owner, who takes it;
// sending says «Sent» with «Undo», which brings the text back and sends nothing; let go, it leaves through the account's
// SMTP server once; sent and left, the worker's task sends it; a reply on its way takes the composer's place, with
// «Undo» for its author and who sends it for the others, after a reload too; each draft opened from «Drafts» shows its
// own words; each row's «Abrir», and its arrow on a phone, says whom its draft is for; a new email refused says why
// and keeps what is written, and one with a mistyped Bcc says which address and marks it; «Drafts» lists the
// person's own; attachments over 25 MB say what they may weigh and are not sent. Each screen captured at 1280, 820
// and 390 (the heavy attachments at 1440, 820 and 375), in Spanish.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { hostPage } from './login';
import { shown } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { openAssistant, pressAssistant } from './topbar';
import {
  draftStatus as status,
  emailAccounts,
  employeeSees,
  INBOX_SIZES as SIZES,
  inboxWithCustomerEmail,
  openContact,
  openedConversation as opened,
  ownerAt,
  replyComposer as composer,
  replyText as text,
  sendDueDrafts,
  sentEmails,
  writeReply,
} from './email-inbox-helpers';

const ACCOUNT = 'citas@salon.example';
const RUN = Date.now();
const LUCIA = `Lucía Ferrer <lucia.${RUN}@cliente.example>`;
const SUBJECT = `Cena de empresa ${RUN}`;

/** The three sizes the refusal of heavy attachments is captured at. */
const HEAVY_SIZES = [
  { label: '1440x900', width: 1440, height: 900 },
  { label: '820x1180', width: 820, height: 1180 },
  { label: '375x667', width: 375, height: 667 },
] as const;

const sending = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-sending]');
const sentNotice = (page: Page) => page.getByTestId('toast').filter({ hasText: 'Enviado' }).first();

inboxWithCustomerEmail(ACCOUNT, { from: LUCIA, subject: SUBJECT, messageId: `lucia-${RUN}@cliente.example`, text: '¿Tenéis sitio para 12 el sábado?' });

const openLucia = (page: Page) => openContact(page, 'Lucía');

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

// On a phone the subject is under To, so a row whose name has a long word is what sends a column under the row.
test('each «Abrir» of «Drafts», and its arrow on a phone, says whom its draft is for', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  const [account] = await emailAccounts(context);
  const saved = await api<{ id: string }>(context, A, 'POST', '/email_inbox/drafts/save', {
    send_key: crypto.randomUUID(),
    account_id: account.id,
    to: [{ address: `compras.${RUN}@frutas.example`, name: 'Hortofruticultores Dávila' }],
    subject: `Pedido de cerezas ${RUN}`,
    text: 'Una caja de cerezas.',
    version: 0,
  });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  await shown(page).locator('[data-testid=email-inbox-drafts-folder]').click();
  const open = shown(page).locator(`[data-testid="email-inbox-drafts-row-${saved.data.id}-open"]`);
  await capturedAtSizes(page, 'email-inbox-drafts-open-named', SIZES, async () => {
    await expect(open).toHaveAttribute('title', 'Abrir: Hortofruticultores Dávila');
    await expect(shown(page).getByRole('button', { name: 'Abrir: Hortofruticultores Dávila', exact: true })).toBeVisible();
  });
  await page.setViewportSize({ width: 375, height: 667 });
  const arrow = shown(page).locator(`[data-testid="email-inbox-drafts-row-${saved.data.id}-expand"]`);
  await expect(arrow).toHaveAttribute('title', 'Mostrar campos ocultos: Hortofruticultores Dávila');
  await api(context, A, 'POST', '/email_inbox/drafts/discard', { id: saved.data.id });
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

test('a new email with a mistyped Bcc says which address and marks it', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await shown(page).locator('[data-testid=email-inbox-primary-action]').click();
  const written = shown(page).locator('[data-testid=email-inbox-compose]');
  // Playwright writes faster than the accounts load: «From» holds its account before anything is kept.
  const from = written.locator('[data-testid=email-inbox-composer-from]');
  await expect.poll(() => from.evaluate((select) => (select as HTMLIonSelectElement).value)).toBeTruthy();
  const to = written.locator('[data-testid=email-inbox-composer-to-input]');
  await to.fill(`proveedor.${RUN}@frutas.example`);
  await to.press('Enter');
  await written.locator('[data-testid=email-inbox-composer-bcc-toggle]').click();
  const bcc = written.locator('[data-testid=email-inbox-composer-bcc-chips-input]');
  await bcc.fill('owner@@example');
  await bcc.press('Enter');
  await written.locator('[data-testid=email-inbox-composer-subject] input').fill(`Pedido ${RUN}`);
  await written.locator('[data-testid=email-inbox-composer-text] textarea').fill('Tres cajas de limones.');
  await written.locator('[data-testid=email-inbox-composer-send]').click();
  const why = written.locator('[data-testid=email-inbox-composer-error]');
  await expect(why).toContainText('«owner@@example» no es una dirección de correo válida.');
  await expect(written.locator('[data-testid=email-inbox-composer-bcc-chips-chip-0]')).toHaveClass(/ei-recipients__chip--refused/);
  await expect(written.locator('[data-testid=email-inbox-composer-to-chip-0]')).not.toHaveClass(/ei-recipients__chip--refused/);
  await capturedAtSizes(page, 'email-inbox-bcc-refused', SIZES, async () => {
    await written.locator('[data-testid=email-inbox-composer-bcc]').scrollIntoViewIfNeeded();
    await expect(why).toBeVisible();
  });
});

test('attachments over 25 MB say what they may weigh, are not sent, and the reply goes on once taken off', async ({ browser }) => {
  test.setTimeout(180_000);
  // On disk: the browser opens it there, while a buffer this heavy would travel to it whole at every pick.
  const folder = mkdtempSync(join(tmpdir(), 'email-inbox-heavy-'));
  const heavy = join(folder, 'planos-26mb.pdf');
  writeFileSync(heavy, Buffer.alloc(27_298_820, '%PDF-1.4\n'));
  const { context, page } = await ownerAt(browser);
  try {
    await openLucia(page);
    await writeReply(page, 'Te mando los planos del salón.');
    const saves: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('/email_inbox/drafts/save')) saves.push(request.url());
    });
    const before = sentEmails().length;
    const chooser = page.waitForEvent('filechooser');
    await composer(page).locator('[data-testid=email-inbox-composer-attach]').click();
    await (await chooser).setFiles(heavy);
    await expect(composer(page).locator('[data-testid=email-inbox-composer-file-0]')).toContainText('planos-26mb.pdf');
    await composer(page).locator('[data-testid=email-inbox-composer-send]').click();
    const why = composer(page).locator('[data-testid=email-inbox-composer-error]');
    await expect(why).toContainText('Los adjuntos pueden pesar como mucho 25 MB.');
    await expect(text(page)).toHaveValue('Te mando los planos del salón.');
    await capturedAtSizes(page, 'email-inbox-heavy-attachments', HEAVY_SIZES, async () => {
      await why.scrollIntoViewIfNeeded();
      await expect(why).toBeVisible();
    });
    expect(saves, 'the heavy file is never sent').toEqual([]);
    expect(sentEmails().length, 'nothing left').toBe(before);
    await composer(page).locator('[data-testid=email-inbox-composer-file-0-remove]').click();
    await expect(status(page)).toContainText('Borrador guardado', { timeout: 15_000 });
  } finally {
    await context.close();
    rmSync(folder, { recursive: true, force: true });
  }
});
