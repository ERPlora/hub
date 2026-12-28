// flow: EMAIL_INBOX-F01 EMAIL_INBOX-F02 EMAIL_INBOX-F03 EMAIL_INBOX-F04
// The email inbox's accounts, in a hidden Chrome against the run's fake mail servers (apps/email_inbox/tests/fake_mail.py,
// started with `--state-dir $E2E_FAKE_MAIL_DIR`; the Hub of the stack trusts their certificate through `SSL_CERT_FILE`
// and their address through `config.settings_e2e`):
// the inbox with no account yet; Settings › «Connect an account»: Google's app password step by step for a Gmail
// address, then the servers written in «Advanced settings» (a domain whose servers are not found, which opens it by
// itself), the server's refusal of a wrong password said in the window, and «Who sees it» in the same window;
// «Correct» and «Disconnect»; a server the Hub writes in once a mistyped address is corrected loses the reason «Connect»
// marked it with. Each screen captured in the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { afterADoubleTap } from './click-landing';
import { api } from './hub-api';
import { shown, THREE_SIZES as FLOW_VIEWPORTS } from './page-on-view';
import { EVIDENCE_SIZES } from './screen';
import { A } from './stack';
import { eachSpecOwnsTheInbox, emailAccounts, FAKE_MAIL, ownerAt, writeServers } from './email-inbox-helpers';
import { capturedAtSizes, REVIEW_SIZES, rowAction } from './service-helpers';

const ADDRESS = 'citas@salon.example';

const dialog = (page: Page, testid: string) => page.locator(`ion-modal[data-testid=${testid}]`);
const field = (page: Page, testid: string) => page.locator(`[data-testid=${testid}] input`);

eachSpecOwnsTheInbox({ at: '/' });

test('the inbox with no account says so, and Settings connects one with its servers written by hand', async ({ browser }) => {
  const page = (await ownerAt(browser, '/email_inbox/inbox')).page;
  await page.goto('/email_inbox/inbox');
  const none = shown(page).locator('[data-testid=email-inbox-no-accounts]');
  await capturedAtSizes(page, 'email-inbox-no-accounts', FLOW_VIEWPORTS, () => expect(none).toContainText('Todavía no hay ninguna cuenta de correo.'));

  await page.goto('/email_inbox/settings');
  await shown(page).locator('[data-testid=email-inbox-settings-connect-first]').click();
  const connect = dialog(page, 'email-inbox-connect');
  await expect(connect).toBeVisible();
  // Gmail's domain is Google's on its own, whatever the lookup finds: the steps to its app password.
  await field(page, 'email-inbox-connect-address').fill('salon@gmail.com');
  const google = connect.locator('[data-testid=email-inbox-connect-google]');
  await expect(google).toContainText('Google pide una contraseña de aplicación', { timeout: 30_000 });
  await expect(google.locator('li')).toHaveText([
    'Enciende la verificación en dos pasos de tu cuenta de Google.',
    'Abre la página de contraseñas de aplicación con la cuenta de Google de este buzón.',
    'Crea una contraseña de aplicación.',
    'Pégala aquí.',
  ]);
  // Ionic's button draws its link inside its own shadow root, which the locator goes through.
  const googlePage = connect.locator('[data-testid=email-inbox-connect-google-app-passwords] a');
  await expect(googlePage).toHaveAttribute('href', 'https://myaccount.google.com/apppasswords');
  await expect(googlePage).toHaveAttribute('target', '_blank');
  await capturedAtSizes(page, 'email-inbox-connect-google', FLOW_VIEWPORTS, async () => {
    await expect(google).toBeVisible();
    // The steps take the notice's width at every size, never squeezed into a column beside its button.
    const notice = (await google.boundingBox())?.width ?? 0;
    const step = (await google.locator('li').first().boundingBox())?.width ?? 0;
    expect(step).toBeGreaterThan(notice / 2);
  });

  await field(page, 'email-inbox-connect-address').fill(ADDRESS);
  await field(page, 'email-inbox-connect-password').fill('mala');
  // salon.example has no published configuration, no MX and no usual name: «Advanced settings» opens by itself.
  await expect(connect.locator('[data-testid=email-inbox-connect-not-found]')).toBeVisible({ timeout: 30_000 });
  await expect(google).toHaveCount(0);
  await writeServers(page);
  await capturedAtSizes(page, 'email-inbox-connect-manual', FLOW_VIEWPORTS, () => expect(connect.locator('[data-testid=email-inbox-imap-host]')).toBeVisible());

  await connect.locator('[data-testid=email-inbox-connect-submit]').click();
  await expect(connect.locator('[data-testid=email-inbox-connect-error]')).toContainText('no acepta la contraseña');
  await capture(page, 'email-inbox-connect-refused-1440');

  await field(page, 'email-inbox-connect-password').fill(FAKE_MAIL.password);
  await afterADoubleTap(page);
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

test('«Connect» with a mistyped address and no password marks each in its box, in plain words', async ({ browser }) => {
  const page = (await ownerAt(browser, '/email_inbox/settings')).page;
  await page.goto('/email_inbox/settings');
  await shown(page).locator('[data-testid=email-inbox-settings-connect-first]').click();
  const connect = dialog(page, 'email-inbox-connect');
  await expect(connect).toBeVisible();
  await field(page, 'email-inbox-connect-address').fill('zza4-qa');
  await connect.locator('[data-testid=email-inbox-connect-submit]').click();
  const address = connect.locator('[data-testid=email-inbox-connect-address]');
  const password = connect.locator('[data-testid=email-inbox-connect-password]');
  await capturedAtSizes(page, 'email-inbox-connect-fields-refused', REVIEW_SIZES, async () => {
    await expect(address.locator('.error-text')).toHaveText('Escribe un correo electrónico válido.');
    await expect(password.locator('.error-text')).toHaveText('Este campo es obligatorio.');
    await expect(password).toHaveClass(/ion-invalid/);
    await expect(connect.locator('[data-testid=email-inbox-connect-error]')).toHaveText('Revisa los datos marcados.');
  });
});

test('the servers the Hub writes in once the address is corrected lose the reason «Connect» marked them with', async ({ browser }) => {
  const page = (await ownerAt(browser, '/email_inbox/settings')).page;
  // The lookup, answered in the browser: a mistyped domain finds nothing, Gmail's finds Google's servers.
  await page.route('**/api/email_inbox/accounts/discover', async (route) => {
    const { address } = route.request().postDataJSON() as { address: string };
    const google = { imap_host: 'imap.gmail.com', imap_port: 993, imap_security: 'ssl', imap_username: address };
    const sending = { smtp_host: 'smtp.gmail.com', smtp_port: 465, smtp_security: 'ssl', smtp_username: address };
    const atGoogle = address.endsWith('@gmail.com');
    await route.fulfill({ json: atGoogle ? { found: true, is_gmail: true, ...google, ...sending } : { found: false, is_gmail: false } });
  });
  await page.goto('/email_inbox/settings');
  await shown(page).locator('[data-testid=email-inbox-settings-connect-first]').click();
  const connect = dialog(page, 'email-inbox-connect');
  await field(page, 'email-inbox-connect-address').fill('zzp@gmial-zzp.es');
  await field(page, 'email-inbox-connect-password').fill('x');
  await expect(connect.locator('[data-testid=email-inbox-connect-not-found]')).toBeVisible({ timeout: 30_000 });
  await connect.locator('[data-testid=email-inbox-connect-submit]').click();
  const hosts = [connect.locator('[data-testid=email-inbox-imap-host]'), connect.locator('[data-testid=email-inbox-smtp-host]')];
  // On a phone the servers are below the fold of the window: the capture brings them into view.
  await capturedAtSizes(page, 'email-inbox-connect-servers-refused', EVIDENCE_SIZES, async () => {
    for (const host of hosts) await expect(host.locator('.error-text')).toHaveText('Este campo es obligatorio.');
    await hosts[1].scrollIntoViewIfNeeded();
  });

  await field(page, 'email-inbox-connect-address').fill('zzp.prueba@gmail.com');
  await expect(field(page, 'email-inbox-imap-host')).toHaveValue('imap.gmail.com', { timeout: 30_000 });
  await capturedAtSizes(page, 'email-inbox-connect-found-after-refusal', EVIDENCE_SIZES, async () => {
    for (const host of hosts) {
      await expect(host).not.toHaveClass(/ion-invalid/);
      await expect(host.getByText('Este campo es obligatorio.')).toHaveCount(0);
    }
    await expect(field(page, 'email-inbox-smtp-host')).toHaveValue('smtp.gmail.com');
    await hosts[1].scrollIntoViewIfNeeded();
  });
});
