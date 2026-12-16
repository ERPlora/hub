// flow: CHAT-F01 CHAT-F02 CHAT-F03 CHAT-F04
// The chat's settings, in a hidden Chrome against the run's fake mail servers (chat-helpers.ts): the owner chooses one
// of the inbox's accounts and saves, the page opens with its link and QR and the account goes first in the inbox with
// «Business chat»; the link copied, the QR's card printed (the browser's print dialog stood in for) and its PNG
// downloaded, and the link leads to the chat page; another account chosen, which takes the new conversations and goes
// first while the earlier ones go on in theirs; and, with no account in the inbox, «Connect account» opens the inbox's
// own window and the account comes back chosen. Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { shown } from './page-on-view';
import { A } from './stack';
import { connectAccount, FAKE_MAIL, forgetAccounts, ownerAt, readMailboxes } from './email-inbox-helpers';
import {
  atEachSize,
  BUSINESS,
  CHAT_ACCOUNT,
  CHAT_PAGE,
  chatSpec,
  customerBrowser,
  forgetChatLimits,
  openChat,
  OTHER_ACCOUNT,
  sendText,
  startChat,
} from './chat-helpers';
import { toastSaying } from './toast-helpers';

test.describe.configure({ mode: 'serial' });

const run = chatSpec({ open: false });

const radio = (page: Page, address: string) => shown(page).getByTestId(`chat-account-${address}`);
const status = (page: Page) => shown(page).getByTestId('chat-page-status');
const inboxRow = (page: Page, name: string) =>
  shown(page).locator('[data-testid=email-inbox-row]:visible', { hasText: name }).first();
/** The accounts of the inbox's column, in their order, «All» left out. */
const accountItems = (page: Page) =>
  shown(page).locator('[data-testid=email-inbox-accounts] li > button:not([data-testid=email-inbox-account-all])');

async function save(page: Page): Promise<void> {
  await shown(page).getByTestId('chat-settings-save').click();
  await expect(shown(page).getByTestId('chat-settings-saved')).toContainText('Ajustes guardados.');
}

test.beforeAll(async ({ browser }) => {
  const { context } = await ownerAt(browser);
  await connectAccount(context, OTHER_ACCOUNT);
  readMailboxes();
});

test('CHAT-F01: the owner chooses the chat’s account and saves: the page opens and the account goes first in the inbox', async ({ browser }) => {
  const { page } = await ownerAt(browser, '/chat/settings');
  await expect(radio(page, CHAT_ACCOUNT)).toBeVisible();
  await expect(radio(page, OTHER_ACCOUNT)).toBeVisible();
  await expect(status(page)).toContainText('Cerrada');
  await expect(shown(page).getByTestId('chat-website-state')).toHaveText('Visible');
  await atEachSize(page, 'settings-closed', () => expect(shown(page).getByTestId('chat-settings')).toBeVisible());

  await radio(page, CHAT_ACCOUNT).click();
  await save(page);
  await expect(status(page)).toContainText('Abierta');
  await expect(shown(page).getByTestId('chat-page-url')).toHaveText(CHAT_PAGE);
  await expect(shown(page).getByTestId('chat-page-qr')).toHaveAttribute('src', /^data:image\/png;base64,/);
  await atEachSize(page, 'settings-open', () => expect(shown(page).getByTestId('chat-page-qr')).toBeVisible());

  await page.goto('/email_inbox/inbox');
  await expect(accountItems(page).first()).toContainText('citas');
  await expect(accountItems(page).first()).toContainText('Chat del negocio');
  await expect(accountItems(page).nth(1)).not.toContainText('Chat del negocio');
  await atEachSize(page, 'inbox-account-first', () => expect(shown(page).getByTestId('email-inbox-view-important')).toBeVisible());
});

test('CHAT-F04: the link copied, the QR’s card printed and its PNG downloaded; the link leads to the chat page', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/chat/settings');
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  await context.addInitScript(() => {
    const counted = window as unknown as { printed: number };
    counted.printed = 0;
    window.print = () => {
      counted.printed += 1;
    };
  });
  await page.reload();
  const url = shown(page).getByTestId('chat-page-url');
  await expect(url).toHaveText(CHAT_PAGE);

  await shown(page).getByTestId('chat-page-copy').click();
  await expect(toastSaying(page, 'Enlace copiado')).toBeVisible();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(CHAT_PAGE);

  await shown(page).getByTestId('chat-page-print').click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  const card = page.locator('body > .ep-print-root [data-testid=chat-qr-sheet-card]');
  await expect(card).toContainText('Escanea para escribirnos');
  await expect(card).toContainText(BUSINESS);
  await expect(card.locator('img[src^="data:image/png;base64,"]')).toHaveCount(1);
  await page.emulateMedia({ media: 'print' });
  await capture(page, 'chat-qr-sheet');
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

  const download = page.waitForEvent('download');
  await shown(page).getByTestId('chat-page-download').click();
  expect((await download).suggestedFilename()).toBe('qr-chat.png');

  const scanned = await customerBrowser(browser);
  try {
    await scanned.page.goto(await url.innerText());
    await expect(scanned.page.getByTestId('chat-start')).toBeVisible();
  } finally {
    await scanned.context.close();
  }
});

test('CHAT-F03: another account takes the new conversations and goes first, and the earlier ones go on in theirs', async ({ browser }) => {
  const { page: phone } = run.customer;
  await openChat(phone);
  await startChat(phone, 'Rosa Prieto', 'rosa@cliente.example');
  await sendText(phone, 'Hola, ¿abrís el lunes?');

  const { page } = await ownerAt(browser, '/chat/settings');
  await radio(page, OTHER_ACCOUNT).click();
  await save(page);
  await expect(shown(page).getByTestId('chat-account-group')).toHaveJSProperty('value', OTHER_ACCOUNT);
  await atEachSize(page, 'settings-changed', () => expect(status(page)).toContainText('Abierta'));

  await sendText(phone, 'Era para un corte de pelo.');
  forgetChatLimits();
  const sara = await customerBrowser(browser);
  try {
    await openChat(sara.page);
    await startChat(sara.page, 'Sara Gil', 'sara@cliente.example');
    await sendText(sara.page, '¿Tenéis cita el martes?');
  } finally {
    await sara.context.close();
  }

  await page.goto('/email_inbox/inbox');
  await expect(accountItems(page).first()).toContainText('info');
  await expect(accountItems(page).first()).toContainText('Chat del negocio');
  await expect(inboxRow(page, 'Rosa Prieto')).toContainText('citas@');
  await expect(inboxRow(page, 'Sara Gil')).toContainText('info@');
  await atEachSize(page, 'inbox-account-changed', () => expect(inboxRow(page, 'Sara Gil')).toBeVisible());
});

test('CHAT-F02: with no account in the inbox, «Connect account» opens the inbox’s window and the account comes back chosen', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/chat/settings');
  await forgetAccounts(context);
  await page.reload();
  const empty = shown(page).getByTestId('chat-account-empty');
  await expect(empty).toContainText('No hay ninguna cuenta en la Bandeja de correo');
  await expect(shown(page).getByTestId('chat-page-card')).toHaveCount(0);
  await expect(shown(page).getByTestId('chat-settings-save')).toHaveCount(0);
  await atEachSize(page, 'settings-empty', () => expect(empty).toBeVisible());

  await shown(page).getByTestId('chat-account-connect').click();
  const connect = page.locator('ion-modal[data-testid=email-inbox-connect]');
  const field = (testid: string) => connect.locator(`[data-testid=${testid}] input`);
  await expect(connect).toBeVisible();
  await field('email-inbox-connect-address').fill(CHAT_ACCOUNT);
  await field('email-inbox-connect-password').fill(FAKE_MAIL.password);
  // salon.example publishes no configuration: the window asks for its servers.
  await expect(connect.getByTestId('email-inbox-connect-not-found')).toBeVisible({ timeout: 30_000 });
  await field('email-inbox-imap-host').fill(FAKE_MAIL.host);
  await field('email-inbox-imap-port').fill(String(FAKE_MAIL.imapPort));
  await field('email-inbox-smtp-host').fill(FAKE_MAIL.host);
  await field('email-inbox-smtp-port').fill(String(FAKE_MAIL.smtpPort));
  await atEachSize(page, 'connect-window', () => expect(connect.getByTestId('email-inbox-imap-host')).toBeVisible());
  await connect.getByTestId('email-inbox-connect-submit').click();
  await expect(connect.getByTestId('email-inbox-access')).toBeVisible({ timeout: 30_000 });
  await afterADoubleTap(page);
  await connect.getByTestId('email-inbox-connect-submit').click();
  await expect(connect).toBeHidden();

  await expect(shown(page).getByTestId('chat-account-group')).toHaveJSProperty('value', CHAT_ACCOUNT);
  await save(page);
  await expect(status(page)).toContainText('Abierta');
  await atEachSize(page, 'settings-connected', () => expect(shown(page).getByTestId('chat-page-qr')).toBeVisible());
});
