// The payment details of a manual invoice in Chrome (apps/invoice/WORKBOOK.md): INVOICE-F27, the owner saves them in
// Invoicing → Issuer and an IBAN that does not add up is said under it; INVOICE-F03, a new invoice comes with them and
// this one says its own; INVOICE-F17 and F18, its page, its paper and the server's A4 say them. The business's payment
// details go back as they were and what the run issues is deleted.
import { expect, test } from '@playwright/test';

import { A, api, login, shown } from './helpers';
import { cleanInvoices, flowShots, issuedIds, openManualInvoice, readyToInvoice } from './invoice-helpers';
import { stamp } from './sale-helpers';
import { choose } from './task-helpers';

const RUN = stamp();
const CUSTOMER = `e2e Cobro ${RUN}`;
const IBAN = 'ES91 2100 0418 4502 0005 1332';
const OWN_METHOD = 'Bank transfer within 30 days';

interface PaymentDetails {
  payment_method: string;
  payment_iban: string;
}

let before: PaymentDetails | undefined;

test.beforeAll(async ({ browser }) => {
  const context = await readyToInvoice(browser);
  const { payment_method, payment_iban } = (await api<PaymentDetails>(context, A, 'GET', '/invoice/issuer')).data;
  before = { payment_method, payment_iban };
  await context.close();
});

test.afterAll(async ({ browser }) => {
  if (before) {
    const context = await browser.newContext({ baseURL: A });
    await login(await context.newPage(), A, '/invoice/invoices');
    const back = await api(context, A, 'POST', '/invoice/payment_details', before);
    expect(back.status, 'the payment details back as they were').toBe(200);
    await context.close();
  }
  cleanInvoices();
});

test('INVOICE-F27: the owner saves the payment details, and an IBAN that does not add up is said under it', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/invoice/issuer');
  const method = shown(page).locator('[data-testid=invoice-payment-payment-method]');
  const iban = shown(page).locator('[data-testid=invoice-payment-payment-iban]');
  const save = shown(page).locator('[data-testid=invoice-payment-save]');
  await expect(shown(page).locator('[data-testid=invoice-payment-title]')).toHaveText('Payment details');
  await method.locator('input').fill('Bank transfer');
  await iban.locator('input').fill('ES91 2100 0418 4502 0005 1333');
  await save.click();
  await expect(iban).toContainText('That IBAN is not valid.');

  await iban.locator('input').fill('es91 2100 0418 4502 0005 1332');
  await save.click();
  await expect(shown(page).locator('[data-testid=invoice-payment-saved]')).toHaveText('Payment details saved.');
  await expect(iban.locator('input')).toHaveValue(IBAN);
  const saved = (await api<PaymentDetails>(page.context(), A, 'GET', '/invoice/issuer')).data;
  expect([saved.payment_method, saved.payment_iban]).toEqual(['Bank transfer', IBAN]);
  await flowShots(page, 'INVOICE-F27', async (p) => {
    await shown(p).locator('[data-testid=invoice-payment-form]').scrollIntoViewIfNeeded();
    await expect(shown(p).locator('[data-testid=invoice-payment-form]')).toBeVisible();
  });
});

test('INVOICE-F03, F17 and F18: a manual invoice comes with them, says its own and prints them', async ({ page }) => {
  const dialog = await openManualInvoice(page);
  // The window follows the business's while untouched.
  const set = await api(page.context(), A, 'POST', '/invoice/payment_details', { payment_method: 'Bank transfer', payment_iban: IBAN });
  expect(set.status).toBe(200);
  const method = dialog.locator('[data-testid=invoice-create-payment-method] input');
  await expect(method).toHaveValue('Bank transfer');
  await expect(dialog.locator('[data-testid=invoice-create-payment-iban] input')).toHaveValue(IBAN);
  await choose(page, dialog.locator('[data-testid=invoice-create-series]'), 'FACT — .*');
  await method.fill(OWN_METHOD);
  await dialog.locator('[data-testid=invoice-recipient-name] input').fill(CUSTOMER);
  await dialog.locator('[data-testid=invoice-recipient-tax-id] input').fill('B12345674');
  await dialog.locator('[data-testid=invoice-recipient-address] input').fill('Calle Luna 3');
  await dialog.locator('[data-testid=invoice-line-1-description] input').fill(`e2e Consulting ${RUN}`);
  await dialog.locator('[data-testid=invoice-line-1-price] input').fill('100');
  await dialog.locator('[data-testid=invoice-line-1-tax-rate] input').fill('21');
  await flowShots(page, 'INVOICE-F03-payment', async (p) => {
    const fields = p.locator('ion-modal[data-testid=invoice-create]:not(.overlay-hidden) [data-testid=invoice-create-payment-iban]');
    await fields.scrollIntoViewIfNeeded();
    await expect(fields).toBeVisible();
  });
  await dialog.locator('[data-testid=invoice-create-submit]').click();
  await expect(dialog).toBeHidden();

  const row = shown(page).locator('[data-testid=invoice-list-row]', { hasText: CUSTOMER });
  await row.click();
  await page.waitForURL(/\/invoice\/invoices\/[0-9a-f-]+$/);
  const id = page.url().split('/').at(-1)!;
  issuedIds.add(id);
  await expect(shown(page).locator('[data-testid=invoice-detail-payment-method]')).toHaveText(OWN_METHOD);
  await expect(shown(page).locator('[data-testid=invoice-detail-payment-iban]')).toHaveText(IBAN);
  await expect(page.locator('[data-testid=invoice-paper-payment-method]').last()).toHaveText(OWN_METHOD);
  await expect(page.locator('[data-testid=invoice-paper-payment-iban]').last()).toHaveText(IBAN);
  await flowShots(page, 'INVOICE-F17-payment', async (p) => {
    await shown(p).locator('[data-testid=invoice-detail-payment-iban]').scrollIntoViewIfNeeded();
    await expect(shown(p).locator('[data-testid=invoice-detail-payment-iban]')).toBeVisible();
  });

  // The server's A4, the one its PDF and its email carry, says the same; changing the business's later changes nothing.
  const html = (await api<{ html: string }>(page.context(), A, 'GET', `/invoice/invoices/document?invoice_id=${id}`)).data.html;
  expect(html).toContain(`<td class="k">Payment method</td><td class="v">${OWN_METHOD}</td>`);
  expect(html).toContain(`<td class="k">IBAN</td><td class="v">${IBAN}</td>`);
  await api(page.context(), A, 'POST', '/invoice/payment_details', { payment_method: 'Bizum', payment_iban: '' });
  const again = (await api<PaymentDetails>(page.context(), A, 'GET', `/invoice/invoices/detail?invoice_id=${id}`)).data;
  expect([again.payment_method, again.payment_iban]).toEqual([OWN_METHOD, IBAN]);
});
