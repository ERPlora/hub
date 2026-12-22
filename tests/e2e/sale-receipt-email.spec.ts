// flow: SALE-F45 — with Sales' «Send the receipt by email» on, a sale's document window sends the receipt as a PDF by
// email: its button is its icon alone, beside the printer, at the three sizes; its window offers only the people of the
// business, whoever charges first (never the customer's email, nor one typed: the server refuses one), and follows the
// email until the mail server takes it. The stack's mail backend is Django's console one: no real email leaves. With an
// account of the email inbox connected (EMAIL_INBOX-F20) it leaves from that account, through the fake mail servers, to
// the customer's email.
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { cardDeletes } from './customer-helpers';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { connectAccount, eachSpecOwnsTheInbox, headerOf, sentEmails } from './email-inbox-helpers';
import { deliver, ensureIssuer } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, drawerOff, type SaleOut, stamp } from './sale-helpers';
import { cleanUpTheReceiptsAfterAll, receiptWindow } from './sale-receipt';
import { OWNER } from './saas-sign-in';
import { A } from './stack';
import { choose } from './task-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Receipt Email ${RUN}`;
const ADDRESS = `ana.${RUN.toLowerCase()}@example.com`;
const MAILBOX = 'citas@salon.example';

/** A sale charged in cash to a customer whose card has an email, with «Send the receipt by email» on, and its ticket
 *  issued by Invoicing. */
async function aChargedSale(context: BrowserContext): Promise<SaleOut> {
  await drawerOff(context);
  await ensureIssuer(context);
  const sku = `E2E-MAIL-${stamp()}`;
  await createProduct(context, { name: `E2E Mail Shirt ${sku}`, sku, price: 1210, tax_category_key: 'product.generic' });
  const card = await api<{ id: string }>(context, A, 'POST', '/customer/customers', { name: CUSTOMER, email: ADDRESS });
  expect(card.status, JSON.stringify(card.data)).toBe(201);
  expect((await api(context, A, 'POST', '/sale/settings', { enable_receipt_email: true })).status).toBe(200);
  const sale = await chargeByApi(context, { lines: [{ product: sku }], payments: [{ method: 'cash', tendered: 2000 }], customer_id: card.data.id });
  await deliver(context, 'sale.sale.completed', sale.id);
  return sale;
}

cleanUpTheReceiptsAfterAll(() => {
  psql('update sale_settings set enable_receipt_email = false');
  psql(cardDeletes(`select id from customer_customer where name = '${CUSTOMER}'`).join('; '));
});

test('SALE-F45: the receipt goes by email to a person of the business, from its icon beside the printer', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  await saveSessionForTheSweep(context);
  const sale = await aChargedSale(context);
  const window = await receiptWindow(page, sale);
  const button = window.locator('[data-testid=sale-document-email]');

  await expect(button).toHaveAccessibleName('Send the receipt by email');
  await expect(button).toHaveAttribute('title', 'Send the receipt by email');
  await expect(button).toHaveText('');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(button).toBeInViewport();
    await expect(window.locator('[data-testid=sale-document-print]')).toBeInViewport();
    await capture(page, `SALE-EMAIL-BUTTON-${size.label}`);
  }

  await button.click();
  const dialog = page.locator('ion-modal[data-testid=sale-receipt-email]');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('ion-select[data-testid=sale-receipt-email-to]')).toHaveJSProperty('value', OWNER.email);
  await expect(dialog.locator('ion-input[data-testid=sale-receipt-email-to]')).toHaveCount(0);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(dialog.locator('[data-testid=sale-receipt-email-submit]')).toBeInViewport();
    await capture(page, `SALE-EMAIL-WINDOW-${size.label}`);
  }

  await dialog.locator('[data-testid=sale-receipt-email-submit]').click();
  const state = dialog.locator('[data-testid=sale-receipt-email-state]');
  await expect(state).toHaveText(`Receipt sent to ${OWNER.email}.`, { timeout: 30_000 });
  await expect(dialog.locator('[data-testid=sale-receipt-email-done]')).toHaveText('Close');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(state).toBeInViewport();
    await capture(page, `SALE-EMAIL-SENT-${size.label}`);
  }
  const kept = psql(`select status || ' ' || to_address from sale_receiptemail where sale_id = '${sale.id}'`);
  expect(kept).toBe(`sent ${OWNER.email}`);
});

test('SALE-F45: the server refuses to send the receipt to an address outside the business', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  const sale = await aChargedSale(context);
  const refused = await api<{ error: { fields: Record<string, string> } }>(context, A, 'POST', '/sale/sales/email', {
    sale_id: sale.id,
    to: ADDRESS,
  });
  expect(refused.status).toBe(422);
  expect(refused.data.error.fields).toEqual({
    to: "From ERPlora's address the email only goes to someone of the business, who forwards it.",
  });
  expect(psql(`select count(*) from sale_receiptemail where sale_id = '${sale.id}'`)).toBe('0');
});

test('SALE-F45: while the receipt is being sent, the window says only that', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  const sale = await aChargedSale(context);
  const window = await receiptWindow(page, sale);
  // The server takes the email and nothing sends it, so the window stays on «Sending…».
  await page.route('**/api/sale/sales/email', (route) =>
    route.fulfill({
      json: { id: crypto.randomUUID(), to: OWNER.email, status: 'queued', requested_at: new Date().toISOString(), sent_at: null, reason: '' },
    }),
  );
  await window.locator('[data-testid=sale-document-email]').click();
  const dialog = page.locator('ion-modal[data-testid=sale-receipt-email]');
  const hint = dialog.locator('[data-testid=sale-receipt-email-hint]');
  await expect(dialog.locator('ion-select[data-testid=sale-receipt-email-to]')).toHaveJSProperty('value', OWNER.email);
  await expect(hint).toHaveCount(0);

  await dialog.locator('[data-testid=sale-receipt-email-submit]').click();
  const state = dialog.locator('[data-testid=sale-receipt-email-state]');
  await expect(state).toHaveText(`Sending the receipt to ${OWNER.email}…`);
  for (const size of FLEET_SIZES) {
    await page.setViewportSize(size);
    await expect(state).toBeInViewport();
    await expect(hint).toHaveCount(0);
    await capture(page, `SALE-EMAIL-SENDING-${size.width}x${size.height}`);
  }
});

test('SALE-F45: with the setting off there is no button', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  const sale = await aChargedSale(context);
  expect((await api(context, A, 'POST', '/sale/settings', { enable_receipt_email: false })).status).toBe(200);
  const window = await receiptWindow(page, sale);
  await expect(window.locator('[data-testid=sale-document-print]')).toBeVisible();
  await expect(window.locator('[data-testid=sale-document-email]')).toHaveCount(0);
});

test.describe('from an account of the email inbox', () => {
  eachSpecOwnsTheInbox({ at: '/sale/sales' });

  test('SALE-F45 EMAIL_INBOX-F20: without an account it only offers the people of the business; with one, it leaves from there to the customer’s email', async ({ page, context }) => {
    await login(page, A, '/sale/sales');
    const sale = await aChargedSale(context);
    let window = await receiptWindow(page, sale);
    await window.locator('[data-testid=sale-document-email]').click();
    const dialog = page.locator('ion-modal[data-testid=sale-receipt-email]');
    await expect(dialog.locator('ion-select[data-testid=sale-receipt-email-to]')).toHaveJSProperty('value', OWNER.email);
    await expect(dialog.locator('[data-testid=sale-receipt-email-from]')).toHaveCount(0);
    await expect(dialog.locator('ion-input[data-testid=sale-receipt-email-to]')).toHaveCount(0);

    await connectAccount(context, MAILBOX);
    window = await receiptWindow(page, sale);
    await window.locator('[data-testid=sale-document-email]').click();
    await choose(page, dialog.locator('[data-testid=sale-receipt-email-from]'), MAILBOX);
    const to = dialog.locator('ion-input[data-testid=sale-receipt-email-to]');
    await expect(to).toHaveJSProperty('value', ADDRESS);
    await expect(dialog).toContainText(`The receipt goes attached as a PDF. Replies reach ${MAILBOX}.`);
    for (const size of FLEET_SIZES) {
      await page.setViewportSize(size);
      await expect(dialog.locator('[data-testid=sale-receipt-email-submit]')).toBeInViewport();
      await capture(page, `SALE-EMAIL-FROM-INBOX-${size.width}x${size.height}`);
    }

    await dialog.locator('[data-testid=sale-receipt-email-submit]').click();
    await expect(dialog.locator('[data-testid=sale-receipt-email-state]')).toHaveText(`Receipt sent to ${ADDRESS}.`, { timeout: 30_000 });
    const sent = sentEmails().filter((raw) => headerOf(raw, 'To').includes(ADDRESS));
    expect(sent.map((raw) => headerOf(raw, 'From'))).toEqual([expect.stringContaining(MAILBOX)]);
    expect(sent[0]).toContain('application/pdf');
    expect(psql(`select status || ' ' || to_address || ' ' || send_from from sale_receiptemail where sale_id = '${sale.id}'`)).toBe(
      `sent ${ADDRESS} ${MAILBOX}`,
    );
  });
});
