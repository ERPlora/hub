// flow: EMAIL_INBOX-F28 EMAIL_INBOX-F29 EMAIL_INBOX-F30
// The inbox's scheduled emails, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts): the
// clock beside «Send» schedules a reply, which shows at the end of its thread and in «Scheduled» while the conversation
// goes on being answered; cancelling it steps on no other reply and brings it back to the composer; its time changes
// and it is sent now from «Scheduled», whose buttons say whom it is for; left for its time, the worker's task sends it
// once; one whose account stops taking its password stays «Not sent», the bell tells whoever scheduled it and «Retry»
// sends it once the password works again; one whose author lost the account is taken from «Scheduled» by whoever
// reaches it. Each screen captured at 1280, 820 and 390, in Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { actionBell, actionPanel, serverCounter } from './action-center';
import { api } from './hub-api';
import { hostPage } from './login';
import { shown } from './page-on-view';
import { EMPLOYEE } from './saas-sign-in';
import { capturedAtSizes, rowAction } from './service-helpers';
import { A } from './stack';
import {
  accountState,
  employeeSees,
  INBOX_SIZES as SIZES,
  inboxWithCustomerEmail,
  openContact,
  openedConversation as opened,
  ownerAt,
  replyComposer as composer,
  replyText as text,
  sendScheduledDue,
  sentEmails,
  writeReply,
} from './email-inbox-helpers';

const ACCOUNT = 'citas@salon.example';
const RUN = Date.now();
const LUCIA = `Lucía Ferrer <lucia.${RUN}@cliente.example>`;
const SUBJECT = `Otra cena ${RUN}`;

const clock = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-later]');
const scheduled = (page: Page) => opened(page).locator('[data-testid=email-inbox-scheduled]');
const notice = (page: Page, words: string) => page.getByTestId('toast').filter({ hasText: words }).first();

inboxWithCustomerEmail(ACCOUNT, { from: LUCIA, subject: SUBJECT, messageId: `lucia-${RUN}@cliente.example`, text: '¿Tenéis sitio el 8 de enero para 20?' });

const openLucia = (page: Page) => openContact(page, 'Lucía');

/** Schedules what the composer holds for tomorrow at 8:00 with the clock's first option. */
async function scheduleForTomorrow(page: Page): Promise<void> {
  await clock(page).click();
  await page.getByTestId('email-inbox-composer-later-morning').click();
  await expect(notice(page, 'Programado para el')).toBeVisible();
}

async function scheduledIds(context: BrowserContext): Promise<string[]> {
  const listed = await api<{ rows: { id: string }[] }>(context, A, 'GET', '/email_inbox/drafts?scheduled=true');
  expect(listed.status).toBe(200);
  return listed.data.rows.map((row) => row.id);
}

test('«Scheduled» says there is nothing scheduled yet', async ({ browser }) => {
  const { page } = await ownerAt(browser, '/email_inbox/inbox?folder=scheduled');
  await capturedAtSizes(page, 'email-inbox-scheduled-empty', SIZES, () =>
    expect(shown(page).locator('[data-testid=email-inbox-scheduled-empty]')).toContainText('No hay nada programado.'),
  );
});

test('the clock schedules a reply, in its thread, and the conversation goes on; cancelling steps on no reply', async ({ browser }) => {
  const { page } = await ownerAt(browser);
  await openLucia(page);
  await writeReply(page, 'Hola, Lucía:\n\nEl viernes 8 de enero tenemos sitio para 20.');
  const morning = page.getByTestId('email-inbox-composer-later-morning');
  // The menu opens under the clock at each size: one opened at another size would point at where the clock was.
  const menuOpen = async () => {
    if (await morning.isVisible()) await page.keyboard.press('Escape');
    await expect(morning).toBeHidden();
    await clock(page).scrollIntoViewIfNeeded();
    await clock(page).click();
    await expect(morning).toContainText('Mañana a las 8:00');
  };
  await capturedAtSizes(page, 'email-inbox-send-later', SIZES, menuOpen);
  await menuOpen();
  await page.getByTestId('email-inbox-composer-later-pick').click();
  const dialog = page.getByTestId('email-inbox-composer-later-dialog');
  await capturedAtSizes(page, 'email-inbox-send-later-pick', SIZES, () => expect(dialog).toContainText('Enviar más tarde'));
  await page.getByTestId('email-inbox-composer-later-dialog-submit').click();
  await expect(notice(page, 'Programado para el')).toContainText('a las 9:00');
  await expect(scheduled(page)).toHaveCount(1);
  await capturedAtSizes(page, 'email-inbox-scheduled-in-thread', SIZES, async () => {
    await scheduled(page).scrollIntoViewIfNeeded();
    await expect(scheduled(page).locator('[data-testid=email-inbox-scheduled-state]')).toContainText('Programado para el');
  });
  await expect(shown(page).locator('[data-testid=email-inbox-draft-mark]').first()).toHaveText('Programado');

  // The composer is free: another reply is written while the first waits for its time.
  await writeReply(page, 'Otra cosa, a medias.');
  await scheduled(page).locator('[data-testid=email-inbox-scheduled-cancel]').click();
  await expect(notice(page, 'Ya hay otra respuesta a medias')).toBeVisible();
  await expect(scheduled(page)).toHaveCount(1);
  await composer(page).locator('[data-testid=email-inbox-composer-discard]').click();
  await page.getByRole('button', { name: 'Descartar', exact: true }).click();
  // Thrown away, the reply folds back into «Write a reply…».
  await expect(composer(page).locator('[data-testid=email-inbox-composer-invite]')).toBeVisible();
  await scheduled(page).locator('[data-testid=email-inbox-scheduled-cancel]').click();
  await expect(scheduled(page)).toHaveCount(0);
  await expect(text(page)).toHaveValue('Hola, Lucía:\n\nEl viernes 8 de enero tenemos sitio para 20.', { timeout: 15_000 });
  await scheduleForTomorrow(page);
});

test('«Scheduled» lists it; its time changes from its row, and it is sent now', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/inbox?folder=scheduled');
  const [id] = await scheduledIds(context);
  const row = (action: string) => shown(page).locator(`[data-testid="email-inbox-scheduled-list-row-${id}-${action}"]`);
  const sends = shown(page).locator('[data-testid=email-inbox-scheduled-row-sends]').first();
  await capturedAtSizes(page, 'email-inbox-scheduled-list', SIZES, () => expect(sends).toContainText('8:00'));
  await expect(row('send-now')).toHaveAttribute('title', 'Enviar ahora: Lucía Ferrer');
  await page.setViewportSize({ width: 375, height: 667 });
  const subject = shown(page).locator('[data-testid=email-inbox-draft-subject]').first();
  await expect(subject, 'on a phone the subject is under To, in the row').toContainText(`Re: ${SUBJECT}`);
  await expect(row('expand'), 'nothing of a row this short waits under it').toHaveCount(0);
  await page.setViewportSize({ width: 1280, height: 860 });
  await row('reschedule').click();
  await page.getByTestId('email-inbox-scheduled-later-submit').click();
  await expect(notice(page, 'Programado para el')).toContainText('a las 9:00');
  await expect(sends).toContainText('9:00');
  const before = sentEmails().length;
  await row('send-now').click();
  await expect(notice(page, 'Enviado')).toBeVisible();
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it once' }).toBe(before + 1);
  expect(await scheduledIds(context)).toEqual([]);
});

test('left for its time, the worker’s task sends it once', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  await openLucia(page);
  await writeReply(page, 'Os lo recuerdo mañana.');
  await scheduleForTomorrow(page);
  const before = sentEmails().length;
  expect(JSON.parse(sendScheduledDue())).toEqual({ emails: 1 });
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it' }).toBe(before + 1);
  await expect(scheduled(page)).toHaveCount(0);
  expect(JSON.parse(sendScheduledDue())).toEqual({ emails: 0 });
  expect(await scheduledIds(context)).toEqual([]);
});

test('one that cannot leave stays «Not sent», the bell says so, and «Retry» sends it', async ({ browser }) => {
  const { context, page } = await ownerAt(browser);
  await openLucia(page);
  await writeReply(page, 'No te preocupes, Lucía: queda cancelada.');
  await scheduleForTomorrow(page);
  accountState(ACCOUNT, 'password_rejected');
  try {
    expect(JSON.parse(sendScheduledDue())).toEqual({ emails: 0 });
    const state = scheduled(page).locator('[data-testid=email-inbox-scheduled-state]');
    await expect(state).toContainText('No enviado');
    await expect(state).toContainText('ha dejado de aceptar la contraseña');
    await expect(shown(page).locator('[data-testid=email-inbox-draft-mark]').first()).toHaveText('No enviado');
    const counter = await serverCounter(context, 'email_inbox.scheduled_failed');
    expect([counter?.count, counter?.title, counter?.action_label]).toEqual([1, '1 correo programado no se ha enviado', 'Ver el correo']);
    await capturedAtSizes(page, 'email-inbox-scheduled-failed', SIZES, async () => {
      await scheduled(page).scrollIntoViewIfNeeded();
      await expect(state).toContainText('No enviado');
    });
    await actionBell(page).click();
    await capturedAtSizes(page, 'email-inbox-scheduled-failed-bell', SIZES, () =>
      expect(actionPanel(page)).toContainText('1 correo programado no se ha enviado'),
    );
    await page.keyboard.press('Escape');
  } finally {
    accountState(ACCOUNT, 'connected');
  }
  const before = sentEmails().length;
  await scheduled(page).locator('[data-testid=email-inbox-scheduled-retry]').click();
  await expect(notice(page, 'Enviado')).toBeVisible();
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it once' }).toBe(before + 1);
  await expect(scheduled(page)).toHaveCount(0);
  expect(await serverCounter(context, 'email_inbox.scheduled_failed')).toBeUndefined();
});

test('one not sent whose author lost the account is taken from «Scheduled» by whoever reaches it', async ({ browser }) => {
  const owner = await ownerAt(browser, '/email_inbox/inbox?folder=scheduled');
  const employee = await hostPage(browser, A, { next: '/email_inbox/inbox', credentials: EMPLOYEE });
  await employeeSees(owner.context);
  const listed = await api<{ rows: { id: string }[] }>(owner.context, A, 'GET', `/email_inbox/conversations?search=${RUN}`);
  const reply = {
    send_key: crypto.randomUUID(),
    version: 0,
    conversation_id: listed.data.rows[0].id,
    to: [{ address: `lucia.${RUN}@cliente.example`, name: 'Lucía Ferrer' }],
    text: 'Os confirmo la mesa del viernes.',
  };
  const saved = await api<{ id: string; version: number }>(employee.context, A, 'POST', '/email_inbox/drafts/save', reply);
  const at = new Date(Date.now() + 86_400_000).toISOString();
  const later = { id: saved.data.id, version: saved.data.version, send_at: at };
  expect((await api(employee.context, A, 'POST', '/email_inbox/drafts/schedule', later)).status).toBe(200);
  // The employee no longer sees the account: at its time it cannot leave, and nobody else may move it but by taking it.
  await employeeSees(owner.context, false);
  expect(JSON.parse(sendScheduledDue())).toEqual({ emails: 0 });
  const row = (action: string) => shown(owner.page).locator(`[data-testid="email-inbox-scheduled-list-row-${saved.data.id}-${action}"]`);
  await capturedAtSizes(owner.page, 'email-inbox-scheduled-orphan', [SIZES[0]], () => expect(row('take')).toContainText('Tomar el borrador'));
  // On a phone the row's actions wait in its three dots.
  const inMenu = owner.page.locator(`ion-popover [data-testid="email-inbox-scheduled-list-row-${saved.data.id}-take"]`);
  await capturedAtSizes(owner.page, 'email-inbox-scheduled-orphan', [SIZES[2]], async () => {
    // The phone's selector says how many there are now, not when the page opened.
    await expect(shown(owner.page).locator('[data-testid=email-inbox-account-select] .select-text')).toHaveText('Programados (1)');
    if (!(await inMenu.isVisible())) await row('menu').click();
    await expect(inMenu).toContainText('Tomar el borrador');
  });
  await owner.page.keyboard.press('Escape');
  await expect(inMenu).toBeHidden();
  await rowAction(owner.page, 'email-inbox-scheduled-list', saved.data.id, 'take');
  await expect(row('reschedule')).toBeVisible();
  const before = sentEmails().length;
  await rowAction(owner.page, 'email-inbox-scheduled-list', saved.data.id, 'retry');
  await expect(notice(owner.page, 'Enviado')).toBeVisible();
  await expect.poll(() => sentEmails().length, { message: 'the fake SMTP server took it once' }).toBe(before + 1);
  await employee.context.close();
});
