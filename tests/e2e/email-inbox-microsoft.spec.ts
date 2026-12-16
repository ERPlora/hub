// flow: EMAIL_INBOX-F23 EMAIL_INBOX-F03
// A Microsoft mailbox in the email inbox, against the run's fake Microsoft (email-inbox-helpers.ts), in the three
// sizes and in Spanish.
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
import { A } from './stack';

const PERSONAL = 'reservas@outlook.com';
const WORK = 'citas@salon.example';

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

/** The answer of Microsoft held at Settings until `release`: the window says it is connecting meanwhile. Released,
 *  every later answer goes straight through. */
async function holdTheReturn(page: Page): Promise<() => void> {
  let release: () => void = () => undefined;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/api/email_inbox/accounts/microsoft/connect', async (route: Route) => {
    await held;
    await route.continue();
  });
  return release;
}

test('an Outlook.com mailbox signs in with Microsoft, is read and answered, and signs in again once withdrawn', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/settings');
  await throughTheFakeMicrosoft(context);
  await FAKE_MICROSOFT.tell('/_fake/sign-in', { user: PERSONAL, personal: true });

  const connect = await connectWindow(page, PERSONAL);
  await expect(connect.locator('[data-testid=email-inbox-connect-password]')).toHaveCount(0);
  await expect(connect.locator('[data-testid=email-inbox-microsoft-sign-in]')).toHaveText('Iniciar sesión con Microsoft');
  await capturedAtSizes(page, 'email-inbox-microsoft-personal', FLOW_VIEWPORTS, () =>
    expect(connect.locator('[data-testid=email-inbox-microsoft]')).toHaveText('Iniciar sesión con Microsoft'),
  );

  const release = await holdTheReturn(page);
  await connect.locator('[data-testid=email-inbox-microsoft-sign-in]').click();
  await page.waitForURL(/\/email_inbox\/settings/);
  const back = dialog(page, 'email-inbox-connect');
  const connecting = back.locator('[data-testid=email-inbox-connect-microsoft-connecting]');
  await capturedAtSizes(page, 'email-inbox-microsoft-connecting', FLOW_VIEWPORTS, () => expect(connecting).toHaveText('Conectando con Microsoft…'));
  release();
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
  const opened = shown(page).locator('[data-testid=email-inbox-conversation]');
  await opened.locator('[data-testid=email-inbox-composer-invite]').click();
  await opened.locator('[data-testid=email-inbox-composer-text] textarea').fill('Sí, a las 21:00 os esperamos.');
  await opened.locator('[data-testid=email-inbox-composer-send]').click();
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
  await expect(status).toHaveAttribute('title', 'Vuelve a iniciar sesión con Microsoft');
  await capturedAtSizes(page, 'email-inbox-microsoft-signed-out', FLOW_VIEWPORTS, () => expect(status).toHaveText('Sin sesión'));

  await rowAction(page, 'email-inbox-settings', account.id, 'signInAgain');
  await page.waitForURL(/\/email_inbox\/settings/);
  await expect(page.getByText(`${PERSONAL} vuelve a estar conectada.`)).toBeVisible({ timeout: 30_000 });
  await expect(status).not.toHaveText('Sin sesión');
});

test('a work account comes back asking for its administrator, with the link to copy for them', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/settings');
  await throughTheFakeMicrosoft(context);
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: A });
  // This machine resolves no MX for salon.example: the Hub's lookup is answered as for a domain on Microsoft 365.
  await page.route('**/api/email_inbox/accounts/discover', (route) =>
    route.fulfill({ json: { found: false, is_gmail: false, microsoft: true } }),
  );
  await FAKE_MICROSOFT.tell('/_fake/sign-in', { user: WORK, refuse: 'admin_approval' });

  const connect = await connectWindow(page, WORK);
  await expect(connect.locator('[data-testid=email-inbox-microsoft]')).toHaveText('Iniciar sesión con Microsoft');
  await capturedAtSizes(page, 'email-inbox-microsoft-work', FLOW_VIEWPORTS, () =>
    expect(connect.locator('[data-testid=email-inbox-microsoft-sign-in]')).toBeVisible(),
  );

  await connect.locator('[data-testid=email-inbox-microsoft-sign-in]').click();
  await page.waitForURL(/\/email_inbox\/settings/);
  const back = dialog(page, 'email-inbox-connect');
  const approval = back.locator('[data-testid=email-inbox-microsoft-approval]');
  await expect(approval).toContainText('Tu organización pide que un administrador', { timeout: 30_000 });
  await expect(approval).not.toContainText('adminconsent');
  await expect(back.locator('[data-testid=email-inbox-connect-error]')).toHaveCount(0);
  await expect(field(page, 'email-inbox-connect-address')).toHaveValue(WORK);
  await capturedAtSizes(page, 'email-inbox-microsoft-approval-needed', FLOW_VIEWPORTS, () =>
    expect(approval.locator('[data-testid=email-inbox-microsoft-copy-consent]')).toHaveText('Copiar enlace para el administrador'),
  );
  await approval.locator('[data-testid=email-inbox-microsoft-copy-consent]').click();
  await expect(page.getByText('Enlace copiado.')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('/organizations/v2.0/adminconsent?');
  expect((await emailAccounts(context)).map((account) => account.address)).not.toContain(WORK);
});

test('a work mailbox signed in with an account of another organization says which account to sign in with', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/email_inbox/settings');
  await throughTheFakeMicrosoft(context);
  await page.route('**/api/email_inbox/accounts/discover', (route) =>
    route.fulfill({ json: { found: false, is_gmail: false, microsoft: true } }),
  );
  await FAKE_MICROSOFT.tell('/_fake/sign-in', { user: 'pepe@otra.example' });
  // Graph refuses a mailbox of another organization with a bare 401, also once the access token is renewed.
  await FAKE_MICROSOFT.tell('/_fake/answer-graph', { path: 'mailFolders/inbox', status: 401, times: 2 });

  const connect = await connectWindow(page, WORK);
  await connect.locator('[data-testid=email-inbox-microsoft-sign-in]').click();
  await page.waitForURL(/\/email_inbox\/settings/);
  const back = dialog(page, 'email-inbox-connect');
  const error = back.locator('[data-testid=email-inbox-connect-error]');
  const said =
    `Has entrado en Microsoft con pepe@otra.example, que no puede abrir ${WORK}. ` +
    'Entra con la cuenta de ese buzón o con una que tenga acceso total a él y permiso para enviar como él.';
  await expect(error).toContainText(said, { timeout: 30_000 });
  await expect(field(page, 'email-inbox-connect-address')).toHaveValue(WORK);
  await capturedAtSizes(page, 'email-inbox-microsoft-other-organization', FLOW_VIEWPORTS, () => expect(error).toContainText(said));
  expect((await emailAccounts(context)).map((account) => account.address)).not.toContain(WORK);
});
