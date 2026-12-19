// flow: SALE-F45 — with Sales' «Send the receipt by email» on, a sale's document window sends the receipt as a PDF by
// email: its button is its icon alone, beside the printer, at the three sizes; its window proposes the email of the
// sale's customer and follows the email until the mail server takes it. The stack's mail backend is Django's console
// one: no real email leaves.
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture } from './captures';
import { cardDeletes } from './customer-helpers';
import { api } from './hub-api';
import { createProduct } from './inventory-helpers';
import { deliver, ensureIssuer } from './invoice-helpers';
import { login, saveSessionForTheSweep } from './login';
import { FLEET_SIZES, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, drawerOff, type SaleOut, stamp } from './sale-helpers';
import { cleanUpTheReceiptsAfterAll, receiptWindow } from './sale-receipt';
import { A } from './stack';

const RUN = stamp();
const CUSTOMER = `e2e Receipt Email ${RUN}`;
const ADDRESS = `ana.${RUN.toLowerCase()}@example.com`;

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

test('SALE-F45: the receipt goes by email to the customer of the sale, from its icon beside the printer', async ({ page, context }) => {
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
  await expect(dialog.locator('[data-testid=sale-receipt-email-to] input')).toHaveValue(ADDRESS);
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(dialog.locator('[data-testid=sale-receipt-email-submit]')).toBeInViewport();
    await capture(page, `SALE-EMAIL-WINDOW-${size.label}`);
  }

  await dialog.locator('[data-testid=sale-receipt-email-submit]').click();
  const state = dialog.locator('[data-testid=sale-receipt-email-state]');
  await expect(state).toHaveText(`Receipt sent to ${ADDRESS}.`, { timeout: 30_000 });
  await expect(dialog.locator('[data-testid=sale-receipt-email-done]')).toHaveText('Close');
  for (const size of THREE_SIZES) {
    await page.setViewportSize(size);
    await expect(state).toBeInViewport();
    await capture(page, `SALE-EMAIL-SENT-${size.label}`);
  }
  const kept = psql(`select status || ' ' || to_address from sale_receiptemail where sale_id = '${sale.id}'`);
  expect(kept).toBe(`sent ${ADDRESS}`);
});

test('SALE-F45: while the receipt is being sent, the window says only that', async ({ page, context }) => {
  await login(page, A, '/sale/sales');
  const sale = await aChargedSale(context);
  const window = await receiptWindow(page, sale);
  // The server takes the email and nothing sends it, so the window stays on «Sending…».
  await page.route('**/api/sale/sales/email', (route) =>
    route.fulfill({
      json: { id: crypto.randomUUID(), to: ADDRESS, status: 'queued', requested_at: new Date().toISOString(), sent_at: null, reason: '' },
    }),
  );
  await window.locator('[data-testid=sale-document-email]').click();
  const dialog = page.locator('ion-modal[data-testid=sale-receipt-email]');
  const hint = dialog.locator('[data-testid=sale-receipt-email-hint]');
  const field = dialog.locator('[data-testid=sale-receipt-email-to] input');
  await expect(field).toHaveValue(ADDRESS);
  await field.fill('');
  await expect(hint).toHaveText('Write the email to send it to.');
  await field.fill(ADDRESS);
  await expect(hint).toHaveCount(0);

  await dialog.locator('[data-testid=sale-receipt-email-submit]').click();
  const state = dialog.locator('[data-testid=sale-receipt-email-state]');
  await expect(state).toHaveText(`Sending the receipt to ${ADDRESS}…`);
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
