// flow: EMAIL_INBOX-F23 EMAIL_INBOX-F03
// A Microsoft mailbox in the email inbox, in a hidden Chrome against the run's fake Microsoft (served by the fake mail
// servers, email-inbox-helpers.ts): an Outlook.com address signs in with Microsoft instead of a password, comes back
// through the platform's return to Settings, «Connecting with Microsoft…», then «Who sees it»; an email to it arrives
// and is answered from the inbox; once the permission is withdrawn the account asks to sign in with Microsoft again,
// and its row does. A work account is told an administrator may have to approve ERPlora, and comes back with that
// refusal and the link to send. Each screen captured in the three sizes, in Spanish.
import { expect, type Page, type Route, test } from '@playwright/test';

import {
  eachSpecOwnsTheInbox,
  emailAccounts,
  FAKE_MICROSOFT,
  fakeMicrosoftUp,
  ownerAt,
  rawEmail,
  readMailboxes,
  throughTheFakeMicrosoft,
} from './email-inbox-helpers';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { capturedAtSizes, rowAction } from './service-helpers';

const PERSONAL = 'reservas@outlook.com';
const WORK = 'citas@salon.example';
const CONSENT = 'https://login.microsoftonline.com/organizations/v2.0/adminconsent?client_id=hub-application';

const dialog = (page: Page, testid: string) => page.locator(`ion-modal[data-testid=${testid}]`);
const field = (page: Page, testid: string) => page.locator(`[data-testid=${testid}] input`);
const contact = (page: Page, name: string) => shown(page).locator('[data-testid=email-inbox-contact]:visible', { hasText: name }).first();

eachSpecOwnsTheInbox({ at: '/' });
test.beforeAll(() => fakeMicrosoftUp());

/** Opens «Connect an account» from Settings and writes `address`. */
async function connectWindow(page: Page, address: string) {
  await page.goto('/email_inbox/settings');
  await shown(page).locator('[data-testid=email-inbox-settings-connect-first], [data-testid=email-inbox-settings-add]').first().click();
  const connect = dialog(page, 'email-inbox-connect');
  await expect(connect).toBeVisible();
  await field(page, 'email-inbox-connect-address').fill(address);
  await expect(connect.locator('[data-testid=email-inbox-microsoft]')).toBeVisible({ timeout: 30_000 });
  return connect;
}

/** The answer of Microsoft held at Settings until `release`: the window says it is connecting meanwhile. */
async function holdTheReturn(page: Page): Promise<() => Promise<void>> {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  const hold = async (route: Route) => {
    await held;
    await route.continue();
  };
  await page.route('**/api/email_inbox/accounts/microsoft/connect', hold);
  return async () => {
    release();
    await page.unroute('**/api/email_inbox/accounts/microsoft/connect', hold);
  };
}

test('an Outlook.com mailbox signs in with Microsoft, is read and answered, and signs in again once withdrawn', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/settings');
  await throughTheFakeMicrosoft(context);
  await FAKE_MICROSOFT.tell('/_fake/sign-in', { user: PERSONAL, personal: true });

  const connect = await connectWindow(page, PERSONAL);
  await expect(connect.locator('[data-testid=email-inbox-connect-password]')).toHaveCount(0);
  await expect(connect.locator('[data-testid=email-inbox-microsoft-sign-in]')).toHaveText('Iniciar sesión con Microsoft');
  await capturedAtSizes(page, 'email-inbox-microsoft-personal', FLOW_VIEWPORTS, () =>
    expect(connect.locator('[data-testid=email-inbox-microsoft]')).toContainText('cuenta personal de Microsoft'),
  );

  const release = await holdTheReturn(page);
  await connect.locator('[data-testid=email-inbox-microsoft-sign-in]').click();
  await page.waitForURL(/\/email_inbox\/settings/);
  const back = dialog(page, 'email-inbox-connect');
  const connecting = back.locator('[data-testid=email-inbox-connect-microsoft-connecting]');
  await capturedAtSizes(page, 'email-inbox-microsoft-connecting', FLOW_VIEWPORTS, () => expect(connecting).toHaveText('Conectando con Microsoft…'));
  await release();
  await expect(back.locator('[data-testid=email-inbox-access]')).toBeVisible({ timeout: 30_000 });
  expect(page.url()).not.toContain('microsoft_');
  await back.locator('[data-testid=email-inbox-connect-submit]').click();
  await expect(back).toBeHidden();

  const [account] = await emailAccounts(context);
  expect(account.address).toBe(PERSONAL);
  const row = shown(page).locator(`[data-testid=email-inbox-settings-account-${account.id}]`);
  await capturedAtSizes(page, 'email-inbox-microsoft-settings', FLOW_VIEWPORTS, () => expect(row.first()).toContainText(PERSONAL));

  readMailboxes();
  const eml = rawEmail({ from: 'Carmen <carmen@correo.example>', to: PERSONAL, subject: 'Mesa para el sábado', text: '¿Tenéis mesa para cuatro?', messageId: `mesa.${Date.now()}@correo.example` });
  await FAKE_MICROSOFT.tell('/_fake/deliver', { mailbox: PERSONAL, eml });
  readMailboxes();
  await page.goto('/email_inbox/inbox');
  await contact(page, 'Carmen').click();
  const opened = dialog(page, 'email-inbox-conversation');
  await opened.locator('[data-testid=email-inbox-reply-text] textarea').fill('Sí, a las 21:00 os esperamos.');
  await opened.locator('[data-testid=email-inbox-reply-send]').click();
  await expect(opened.locator('[data-testid=email-inbox-message-state]').last()).toContainText('Enviado', { timeout: 30_000 });
  await expect
    .poll(async () => ((await FAKE_MICROSOFT.tell('/_fake/sent')) as { raw: string }[]).some((sent) => sent.raw.includes('a las 21:00')), {
      message: 'the reply left through Microsoft',
    })
    .toBe(true);
  await opened.locator('[data-testid=email-inbox-conversation-close]').click();

  await FAKE_MICROSOFT.tell('/_fake/revoke', {});
  readMailboxes();
  await page.reload();
  const notice = shown(page).locator(`[data-testid=email-inbox-password-${account.id}]`);
  await capturedAtSizes(page, 'email-inbox-microsoft-signed-out-notice', FLOW_VIEWPORTS, () =>
    expect(notice).toContainText('ha perdido el permiso de Microsoft'),
  );
  await page.goto('/email_inbox/settings');
  const status = shown(page).locator('[data-testid=email-inbox-settings-status]').first();
  await capturedAtSizes(page, 'email-inbox-microsoft-signed-out', FLOW_VIEWPORTS, () => expect(status).toHaveText('Vuelve a iniciar sesión con Microsoft'));

  await rowAction(page, 'email-inbox-settings', account.id, 'signInAgain');
  await page.waitForURL(/\/email_inbox\/settings/);
  await expect(page.getByText(`${PERSONAL} vuelve a estar conectada.`)).toBeVisible({ timeout: 30_000 });
  await expect(status).not.toHaveText('Vuelve a iniciar sesión con Microsoft');
});

test('a work account is told about the administrator’s approval, and comes back refused with the link to send', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/settings');
  await throughTheFakeMicrosoft(context);
  // This machine resolves no MX for salon.example: the Hub's lookup is answered as for a domain on Microsoft 365.
  await page.route('**/api/email_inbox/accounts/discover', (route) =>
    route.fulfill({ json: { found: false, is_gmail: false, microsoft: { kind: 'work', admin_consent_url: CONSENT } } }),
  );
  await FAKE_MICROSOFT.tell('/_fake/sign-in', { user: WORK, refuse: 'admin_approval' });

  const connect = await connectWindow(page, WORK);
  await expect(connect.locator('[data-testid=email-inbox-microsoft-approval]')).toContainText('apruebe ERPlora');
  await expect(connect.locator('[data-testid=email-inbox-microsoft-shared]')).toContainText('«Acceso total» y «Enviar como»');
  await capturedAtSizes(page, 'email-inbox-microsoft-work', FLOW_VIEWPORTS, () =>
    expect(connect.locator('[data-testid=email-inbox-microsoft-consent-copy]')).toBeVisible(),
  );

  await connect.locator('[data-testid=email-inbox-microsoft-sign-in]').click();
  await page.waitForURL(/\/email_inbox\/settings/);
  const back = dialog(page, 'email-inbox-connect');
  await expect(back.locator('[data-testid=email-inbox-connect-error]')).toContainText('Tu organización pide que un administrador', { timeout: 30_000 });
  await expect(field(page, 'email-inbox-connect-address')).toHaveValue(WORK);
  await capturedAtSizes(page, 'email-inbox-microsoft-approval-needed', FLOW_VIEWPORTS, () =>
    expect(back.locator('[data-testid=email-inbox-microsoft-sign-in]')).toBeVisible(),
  );
  expect((await emailAccounts(context)).map((account) => account.address)).not.toContain(WORK);
});
