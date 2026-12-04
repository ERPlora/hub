// flow: EMAIL_INBOX-F01 EMAIL_INBOX-F02 EMAIL_INBOX-F03 EMAIL_INBOX-F04
// The email inbox's accounts, in a hidden Chrome against the run's fake mail servers (apps/email_inbox/tests/fake_mail.py,
// started with `--state-dir $E2E_FAKE_MAIL_DIR`; the Hub of the stack trusts their certificate through `SSL_CERT_FILE`):
// the inbox with no account yet; Settings › «Connect an account» with the servers written by hand (a domain whose
// servers are not found), the server's refusal of a wrong password said in the window, and «Who sees it» in the same
// window; «Correct» and «Disconnect». Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { A, api, capture, shown, turnOffTurnedOn, turnOnMissing } from './helpers';
import { closeWindows, emailAccounts, FAKE_MAIL, fakeMailUp, forgetAccounts, ownerAt } from './email-inbox-helpers';
import { capturedAtSizes, FLOW_VIEWPORTS, rowAction } from './service-helpers';

const ADDRESS = 'citas@salon.example';
const turnedOn: string[] = [];

const dialog = (page: Page, testid: string) => page.locator(`ion-modal[data-testid=${testid}]`);
const field = (page: Page, testid: string) => page.locator(`[data-testid=${testid}] input`);

test.afterEach(() => closeWindows());

test.beforeAll(async ({ browser }) => {
  fakeMailUp();
  const { context } = await ownerAt(browser, '/');
  await turnOnMissing(context, A, ['customer', 'email_inbox'], turnedOn);
  await forgetAccounts(context);
  await closeWindows();
});
test.afterAll(async ({ browser }) => {
  const { context } = await ownerAt(browser, '/');
  await forgetAccounts(context);
  await turnOffTurnedOn(context, A, turnedOn);
  await closeWindows();
});

test('the inbox with no account says so, and Settings connects one with its servers written by hand', async ({ browser }) => {
  const page = (await ownerAt(browser, '/email_inbox/inbox')).page;
  await page.goto('/email_inbox/inbox');
  const none = shown(page).locator('[data-testid=email-inbox-no-accounts]');
  await capturedAtSizes(page, 'email-inbox-no-accounts', FLOW_VIEWPORTS, () => expect(none).toContainText('Todavía no hay ninguna cuenta de correo.'));

  await page.goto('/email_inbox/settings');
  await shown(page).locator('[data-testid=email-inbox-settings-connect-first]').click();
  const connect = dialog(page, 'email-inbox-connect');
  await expect(connect).toBeVisible();
  await field(page, 'email-inbox-connect-address').fill(ADDRESS);
  await field(page, 'email-inbox-connect-password').fill('mala');
  // salon.example has no published configuration: the window asks for the servers.
  await expect(connect.locator('[data-testid=email-inbox-connect-not-found]')).toBeVisible({ timeout: 30_000 });
  await field(page, 'email-inbox-imap-host').fill(FAKE_MAIL.host);
  await field(page, 'email-inbox-imap-port').fill(String(FAKE_MAIL.imapPort));
  await field(page, 'email-inbox-smtp-host').fill(FAKE_MAIL.host);
  await field(page, 'email-inbox-smtp-port').fill(String(FAKE_MAIL.smtpPort));
  await capturedAtSizes(page, 'email-inbox-connect-manual', FLOW_VIEWPORTS, () => expect(connect.locator('[data-testid=email-inbox-imap-host]')).toBeVisible());

  await connect.locator('[data-testid=email-inbox-connect-submit]').click();
  await expect(connect.locator('[data-testid=email-inbox-connect-error]')).toContainText('no acepta la contraseña');
  await capture(page, 'email-inbox-connect-refused-1440');

  await field(page, 'email-inbox-connect-password').fill(FAKE_MAIL.password);
  await connect.locator('[data-testid=email-inbox-connect-submit]').click();
  await expect(connect.locator('[data-testid=email-inbox-access]')).toBeVisible({ timeout: 30_000 });
  await capturedAtSizes(page, 'email-inbox-connect-access', FLOW_VIEWPORTS, () =>
    expect(connect.locator('[data-testid^=email-inbox-access-person-]').first()).toBeVisible(),
  );
  await connect.locator('[data-testid=email-inbox-connect-submit]').click();
  await expect(connect).toBeHidden();

  const row = shown(page).locator(`[data-testid=email-inbox-settings-account-${(await emailAccounts(page.context()))[0].id}]`);
  await capturedAtSizes(page, 'email-inbox-settings', FLOW_VIEWPORTS, () => expect(row.first()).toContainText(ADDRESS));
});

test('«Correct» says what the server answers, and «Disconnect» asks first and takes the account away', async ({ browser }) => {
  const page = (await ownerAt(browser, '/email_inbox/settings')).page;
  const [account] = await emailAccounts(page.context());
  expect(account?.address).toBe(ADDRESS);
  await page.goto('/email_inbox/settings');
  const rows = shown(page).locator('[data-testid=email-inbox-settings-row]:visible');
  await expect(rows.first()).toContainText(ADDRESS);

  const answer = await api<{ id: string }>(page.context(), A, 'POST', '/email_inbox/accounts/update', {
    account_id: account.id,
    password: FAKE_MAIL.password,
    ...FAKE_MAIL.servers(ADDRESS),
  });
  expect(answer.status, JSON.stringify(answer.data)).toBe(200);

  await rowAction(page, 'email-inbox-settings', account.id, 'fix');
  const fix = dialog(page, 'email-inbox-fix');
  await expect(fix).toBeVisible();
  await field(page, 'email-inbox-fix-password').fill('mala');
  await fix.locator('[data-testid=email-inbox-fix-submit]').click();
  await expect(fix.locator('[data-testid=email-inbox-fix-error]')).toContainText('no acepta la contraseña');
  await capturedAtSizes(page, 'email-inbox-fix-refused', FLOW_VIEWPORTS, () => expect(fix.locator('[data-testid=email-inbox-fix-error]')).toBeVisible());
  await field(page, 'email-inbox-fix-password').fill(FAKE_MAIL.password);
  await fix.locator('[data-testid=email-inbox-fix-submit]').click();
  await expect(fix).toBeHidden();

  await rowAction(page, 'email-inbox-settings', account.id, 'disconnect');
  const confirm = dialog(page, 'email-inbox-disconnect');
  await expect(confirm).toContainText('Los correos siguen en el buzón.');
  await capture(page, 'email-inbox-disconnect-1440');
  await confirm.locator('[data-testid=email-inbox-disconnect-submit]').click();
  await expect(page.getByText('Cuenta desconectada.')).toBeVisible();
  await expect(shown(page).locator('[data-testid=email-inbox-settings-connect-first]')).toBeVisible();
  expect(await emailAccounts(page.context())).toEqual([]);
});
