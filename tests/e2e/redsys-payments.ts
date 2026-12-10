// What the Redsys specs do alike: the public test terminal of Redsys on `a`, a table of the run with its open check to
// pay, Redsys's test page answered in the browser and its signed notice, and the run's payments written straight in the
// database (as a charge or a refused refund leaves them) and removed after it.
import { createCipheriv, createHmac } from 'node:crypto';

import { type BrowserContext, expect, type Page } from '@playwright/test';

import { browserPrints, stubBrowserPrint } from './browser-print';
import { api } from './hub-api';
import { psql } from './psql';
import { rowAction } from './service-helpers';
import { A } from './stack';
import { newTableCode, type PhoneRun, publicCall, runTable } from './online-order-helpers';

// The key Redsys publishes for its test merchant, 999008881 terminal 001.
export const TEST_MERCHANT = { merchant_code: '999008881', terminal: '001', table_payments: true };
export const TEST_KEY = 'sq7HjrUOBfKmC576ILgskD5srU870gJ7';

/** Redsys's test page answered in `context`'s browser and its real one never reached: the forms posted to the test page,
 *  and each address of the real one the browser tried. */
export async function standInForRedsys(context: BrowserContext) {
  const leftFor: string[] = [];
  await context.route('https://sis.redsys.es/**', async (route) => {
    leftFor.push(route.request().url());
    await route.abort();
  });
  const posted: Record<string, string>[] = [];
  await context.route('https://sis-t.redsys.es:25443/**', async (route) => {
    posted.push(Object.fromEntries(new URLSearchParams(route.request().postData() ?? '')));
    await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Redsys</title><p>Redsys</p>' });
  });
  return { leftFor, posted };
}

/** The parameters the browser's form sends to Redsys, as Redsys reads them. */
export function sentToRedsys(fields: Record<string, string>): Record<string, unknown> {
  return JSON.parse(Buffer.from(fields.Ds_MerchantParameters, 'base64url').toString('utf8'));
}

/** `parameters` signed with `key` as Redsys signs its notice (HMAC_SHA512_V2): the order's own key, the order encrypted
 *  with the first 16 characters of the secret (AES-128-CBC), keys the HMAC-SHA512 of the encoded parameters. */
function signedByRedsys(parameters: Record<string, string>, key: string): Record<string, string> {
  const encoded = Buffer.from(JSON.stringify(parameters)).toString('base64url');
  const cipher = createCipheriv('aes-128-cbc', Buffer.from(key.slice(0, 16)), Buffer.alloc(16));
  const orderKey = Buffer.concat([cipher.update(parameters.Ds_Order), cipher.final()]).toString('base64');
  const signature = createHmac('sha512', orderKey).update(encoded).digest('base64url');
  return { Ds_SignatureVersion: 'HMAC_SHA512_V2', Ds_MerchantParameters: encoded, Ds_Signature: signature };
}

/** Redsys's notice that the payment it was `sent` was authorised, with the fields and the forms Redsys gives them. */
export function paidNotice(sent: Record<string, unknown>): Record<string, string> {
  const parameters = {
    Ds_Date: '04%2F12%2F2026',
    Ds_Hour: '13%3A05',
    Ds_SecurePayment: '1',
    Ds_Card_Country: '724',
    Ds_Amount: String(sent.Ds_Merchant_Amount),
    Ds_Currency: '978',
    Ds_Order: String(sent.Ds_Merchant_Order),
    Ds_MerchantCode: String(sent.Ds_Merchant_MerchantCode),
    Ds_Terminal: String(Number(sent.Ds_Merchant_Terminal)),
    Ds_Response: '0000',
    Ds_MerchantData: '',
    Ds_TransactionType: '0',
    Ds_ConsumerLanguage: '1',
    Ds_AuthorisationCode: '283912',
    Ds_Card_Brand: '1',
  };
  return signedByRedsys(parameters, TEST_KEY);
}

/** The run's table `number`, with paying from the table on at Redsys's test terminal: its QR's code and its open check,
 *  with `quantity` of the run's dish. */
export async function checkToPay(phoneRun: PhoneRun, number: string, quantity: string) {
  const { owner, run } = phoneRun;
  expect((await api(owner, A, 'POST', '/redsys/settings/key', { key: TEST_KEY })).status).toBe(200);
  expect((await api(owner, A, 'POST', '/redsys/settings', TEST_MERCHANT)).status).toBe(200);
  const tableId = await runTable(phoneRun, number);
  const code = await newTableCode(owner, tableId);
  const seated = await api<{ order_id: string }>(owner, A, 'POST', '/table/sessions/open', { table_id: tableId });
  const line = { order_id: seated.data.order_id, product_id: run.productId, quantity };
  expect((await api(owner, A, 'POST', '/sale/orders/add_line', line)).status).toBe(200);
  return { code, checkId: seated.data.order_id };
}

/** A table of the run whose phone started paying 2 of the run's dish: the payment's id, title and order, and its check. */
export async function unconfirmedPayment(phoneRun: PhoneRun, number: string) {
  const made = await checkToPay(phoneRun, number, '2');
  await phoneRun.phone.goto(`${A}/p/a/order/${made.code}`);
  const check = await publicCall<{ version: number }>(phoneRun.phone, 'online_order.public.check', { code: made.code });
  const pay = { code: made.code, order_id: made.checkId, version: check.body.version };
  const started = await publicCall<{ id: string }>(phoneRun.phone, 'online_order.public.pay', pay);
  expect(started.status, JSON.stringify(started.body)).toBe(200);
  const read = await api<{ title: string; order_number: string }>(phoneRun.owner, A, 'GET', `/redsys/payments/detail?id=${started.body.id}`);
  return { id: started.body.id, checkId: made.checkId, ...read.data };
}

/** «Print receipt» on the row of `paymentId` in the list `table`, with no receipt printer: the device prints it once
 *  (its print dialog stood in for, and never closed) and only then is it noted as printed. */
export async function printedOnDevice(page: Page, table: string, paymentId: string): Promise<void> {
  await stubBrowserPrint(page);
  const onDevice = page.waitForResponse(
    (response) => response.url().endsWith('/api/redsys/payments/print_receipt') && response.request().postDataJSON()?.on_device === true,
  );
  await rowAction(page, table, paymentId, 'print');
  expect((await onDevice).status()).toBe(200);
  expect(await browserPrints(page)).toBe(1);
}

/** The run's payments of `checkId`, their refunds and Redsys's settings, gone. */
export function forgetRedsys(checkId: string): void {
  if (checkId) {
    const ours = `select id from redsys_payment where order_id = '${checkId}'`;
    psql(`delete from redsys_refund where payment_id in (${ours}); delete from redsys_payment where order_id = '${checkId}'`);
  }
  psql('delete from redsys_settings');
}

export function insertPayment(orderNumber: string, status: string, receiptPending: boolean): string {
  psql(`insert into redsys_payment (id, order_id, title, lines, amount, order_number, environment, merchant_code,
    terminal, status, response_code, authorization_code, receipt_pending, decided_by, created_at)
    values (gen_random_uuid(), gen_random_uuid(), 'e2e Mesa ${orderNumber}', '[]', 2550, '${orderNumber}', 'test',
    '999008881', '001', '${status}', '0000', '283912', ${receiptPending}, '', now())`);
  return psql(`select id from redsys_payment where order_number = '${orderNumber}'`);
}

/** A refund of `amount` cents of `paymentId`, for `reason`, that Redsys refused with `code` or did not answer (empty). */
export function insertRefund(paymentId: string, amount: number, code: string, reason = 'rejected'): string {
  return psql(`with made as (insert into redsys_refund (id, payment_id, amount, reason, status, response_code, created_at,
    resolved_by) values (gen_random_uuid(), '${paymentId}', ${amount}, '${reason}', 'failed', '${code}', now(), '')
    returning id) select id from made`);
}

export function forgetPayments(orderNumbers: string[]): void {
  const quoted = orderNumbers.map((number) => `'${number}'`).join(', ');
  const ours = `select id from redsys_payment where order_number in (${quoted})`;
  psql(`delete from redsys_refund where payment_id in (${ours}); delete from redsys_payment where id in (${ours})`);
}
