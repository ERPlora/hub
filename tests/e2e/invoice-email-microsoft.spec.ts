// flow: INVOICE-F26 EMAIL_INBOX-F20
// An invoice emailed from a Microsoft account of the email inbox that lost its permission, in Chrome and in Spanish:
// the window asks to sign in with Microsoft again, never to correct a password the account does not have.
import { type BrowserContext, expect, request, test } from '@playwright/test';

import { eachSpecOwnsTheInbox, emailAccounts, FAKE_MICROSOFT, fakeMicrosoftUp, ownerAt, readMailboxes } from './email-inbox-helpers';
import { api } from './hub-api';
import { cleanInvoices, issueByHand, openDialog, openInvoice, readyToInvoice } from './invoice-helpers';
import { THREE_SIZES } from './page-on-view';
import { capturedAtSizes } from './service-helpers';
import { A } from './stack';
import { choose } from './task-helpers';
import { pressBarAction } from './topbar';

const MAILBOX = 'facturas@outlook.com';
let invoice: { id: string; number: string };

eachSpecOwnsTheInbox({ at: '/' });

test.beforeAll(async ({ browser }) => {
  fakeMicrosoftUp();
  const context = await readyToInvoice(browser);
  invoice = await issueByHand(context, {
    customer_name: 'e2e Correo Microsoft',
    customer_tax_id: 'B12345674',
    customer_address: 'Calle Luna 3',
    lines: [{ description: 'Consultoría', quantity: '1', unit_price: 10000, tax_rate: '21' }],
  });
  await context.close();
});

test.afterAll(() => cleanInvoices());

/** Connects `address`, a mailbox of Outlook.com, by signing in with Microsoft through the API, as the window does. */
async function connectByMicrosoft(context: BrowserContext, address: string): Promise<void> {
  await FAKE_MICROSOFT.tell('/_fake/sign-in', { user: address, personal: true });
  const started = await api<{ url: string }>(context, A, 'POST', '/email_inbox/accounts/microsoft/sign-in', { address });
  expect(started.status, JSON.stringify(started.data)).toBe(200);
  const fake = await request.newContext({ ignoreHTTPSErrors: true });
  const page = await fake.get(started.data.url, { maxRedirects: 0 });
  const back = new URL(page.headers().location);
  await fake.dispose();
  const returned = { state: back.searchParams.get('state'), code: back.searchParams.get('code') };
  const connected = await api(context, A, 'POST', '/email_inbox/accounts/microsoft/connect', returned);
  expect(connected.status, JSON.stringify(connected.data)).toBe(200);
}

test('a Microsoft account that lost its permission asks to sign in with Microsoft again, not for a password', async ({ browser }) => {
  const { context, page } = await ownerAt(browser, '/invoice/invoices');
  await connectByMicrosoft(context, MAILBOX);
  await FAKE_MICROSOFT.tell('/_fake/revoke', {});
  readMailboxes();
  expect((await emailAccounts(context)).find((account) => account.address === MAILBOX)?.status).toBe('password_rejected');

  await openInvoice(page, invoice);
  await pressBarAction(page, 'invoice-document-email');
  const dialog = openDialog(page, 'invoice-email');
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-testid=invoice-email-to] input').fill('ana.lopez@example.com');
  await choose(page, dialog.locator('[data-testid=invoice-email-from]'), MAILBOX);
  await dialog.locator('[data-testid=invoice-email-submit]').click();

  const error = dialog.locator('[data-testid=invoice-email-error]');
  const said =
    'La dirección desde la que se iba a enviar ha perdido el permiso de Microsoft. ' +
    'Vuelve a iniciar sesión con Microsoft en los Ajustes de la Bandeja de correo y vuelve a enviarlo.';
  await expect(error).toContainText(said);
  await expect(error).not.toContainText('contraseña');
  await capturedAtSizes(page, 'invoice-email-microsoft-signed-out', THREE_SIZES, () => expect(error).toContainText(said));
});
