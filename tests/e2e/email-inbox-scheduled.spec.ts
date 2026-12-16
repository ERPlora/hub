// flow: EMAIL_INBOX-F28 EMAIL_INBOX-F29 EMAIL_INBOX-F30
// The inbox's scheduled emails, in a hidden Chrome against the run's fake mail servers (email-inbox-helpers.ts): the
// clock beside «Send» schedules a reply, which shows at the end of its thread and in «Scheduled» while the conversation
// goes on being answered; cancelling it steps on no other reply and brings it back to the composer; its time changes
// and it is sent now from «Scheduled»; left for its time, the worker's task sends it once; one whose account stops
// taking its password stays «Not sent», the bell tells whoever scheduled it and «Retry» sends it once the password works
// again. Each screen captured at 1280, 820 and 390, in Spanish.
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { actionBell, actionPanel, serverCounter } from './action-center';
import { api } from './hub-api';
import { shown } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import {
  accountState,
  allDelivered,
  deliver,
  eachSpecOwnsTheInbox,
  ownerAt,
  rawEmail,
  readMailboxes,
  sendScheduledDue,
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
const SUBJECT = `Otra cena ${RUN}`;

const opened = (page: Page) => shown(page).locator('[data-testid=email-inbox-conversation]');
const composer = (page: Page) => opened(page).locator('[data-testid=email-inbox-composer]');
const text = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-text] textarea');
const status = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-status]');
const clock = (page: Page) => composer(page).locator('[data-testid=email-inbox-composer-later]');
const scheduled = (page: Page) => opened(page).locator('[data-testid=email-inbox-scheduled]');
const notice = (page: Page, words: string) => page.getByTestId('toast').filter({ hasText: words }).first();

eachSpecOwnsTheInbox({ connect: ACCOUNT, read: true });

test.beforeAll(async () => {
  deliver(ACCOUNT, rawEmail({ from: LUCIA, to: ACCOUNT, subject: SUBJECT, messageId: `lucia-${RUN}@cliente.example`, text: '¿Tenéis sitio el 8 de enero para 20?' }));
  await expect.poll(() => allDelivered(), { message: 'the fake mailbox took the email' }).toBe(true);
  readMailboxes();
});

async function openLucia(page: Page): Promise<void> {
  await shown(page).locator('[data-testid=email-inbox-contact]', { hasText: 'Lucía' }).first().click();
  await expect(opened(page)).toBeVisible();
}

async function writeReply(page: Page, words: string): Promise<void> {
  await expect(composer(page)).toBeVisible();
  const invite = composer(page).locator('[data-testid=email-inbox-composer-invite]');
  if (await invite.isVisible()) await invite.click();
  await text(page).fill(words);
  await expect(status(page)).toContainText('Borrador guardado', { timeout: 15_000 });
}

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
