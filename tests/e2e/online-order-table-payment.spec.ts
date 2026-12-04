// A table's phone pays its check by card through the business's public door (REDSYS-F03, REDSYS-F04): it reads what is
// left to pay, starts the payment, whose signed form sends the customer back to the table's page, and reads how it is
// going. Redsys's own operations are not at the door: only Online orders' calls hold what they ask. On the table's page,
// the customer sees the check, pays it on Redsys's test page (answered here: nothing leaves for the Internet, and the real
// Redsys is never reached), Redsys's signed notice charges it and, back at the table, «Your payment» says it is confirmed.
import { createCipheriv, createHmac } from 'node:crypto';

import { expect, test } from '@playwright/test';

import { A, api, psql, shown } from './helpers';
import { cleanInvoices, ensureIssuer, snapshotSeries } from './invoice-helpers';
import { endPhoneRun, newTableCode, type PhoneRun, publicCall, runTable, startPhoneRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { capturedAtEachSize, capturedFitting, THREE_SIZES } from './screen';

// The key Redsys publishes for its test merchant, 999008881 terminal 001.
const TEST_MERCHANT = { merchant_code: '999008881', terminal: '001', table_payments: true };
const TEST_KEY = 'sq7HjrUOBfKmC576ILgskD5srU870gJ7';

interface Check { payable: boolean; reason: string | null; order_id: string; version: number; total: number }
interface Started { id: string; url: string; fields: Record<string, string> }

function sentToRedsys(fields: Record<string, string>): Record<string, unknown> {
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
function paidNotice(sent: Record<string, unknown>): Record<string, string> {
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
async function checkToPay(phoneRun: PhoneRun, number: string, quantity: string) {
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

/** The run's payments of `checkId` and Redsys's settings, gone. */
function forgetRedsys(checkId: string): void {
  if (checkId) psql(`delete from redsys_payment where order_id = '${checkId}'`);
  psql('delete from redsys_settings');
}

test("a table's phone reads its check, starts paying it and reads how it is going", async ({ browser }) => {
  const stamp = Date.now();
  const phoneRun = await startPhoneRun(browser, `Pay ${stamp}`, { name: `Paid dish ${stamp}`, sku: `PAY${stamp}`, price: 750 });
  const { phone } = phoneRun;
  let checkId = '';
  try {
    const made = await checkToPay(phoneRun, `P${stamp % 1000}`, '1');
    const code = made.code;
    checkId = made.checkId;

    await phone.goto(`${A}/p/a/order/${code}`);
    const check = await publicCall<Check>(phone, 'online_order.public.check', { code });
    expect(check.status, JSON.stringify(check.body)).toBe(200);
    expect(check.body).toMatchObject({ payable: true, reason: null, order_id: checkId, total: 750 });

    const pay = { code, order_id: checkId, version: check.body.version };
    const started = await publicCall<Started>(phone, 'online_order.public.pay', pay);
    expect(started.status, JSON.stringify(started.body)).toBe(200);
    expect(started.body.url).toBe('https://sis-t.redsys.es:25443/sis/realizarPago');
    const back = new URL(`/p/a/order/${code}`, phone.url()).href;
    expect(sentToRedsys(started.body.fields)).toMatchObject({ Ds_Merchant_UrlOK: back, Ds_Merchant_UrlKO: back, Ds_Merchant_Amount: 750 });

    const going = await publicCall<{ status: string; amount: number }>(phone, 'online_order.public.payment', { code, id: started.body.id });
    expect([going.status, going.body.status, going.body.amount]).toEqual([200, 'unconfirmed', 750]);

    const elsewhere = { ...pay, return_path: '/p/a/order/x' };
    expect((await publicCall(phone, 'redsys.payment.start', elsewhere)).status).toBe(404);
    expect((await publicCall(phone, 'online_order.public.pay', elsewhere)).status).toBe(422);
  } finally {
    forgetRedsys(checkId);
    await endPhoneRun(phoneRun);
  }
});

test("REDSYS-F03 REDSYS-F04: the customer sees the check, pays it on Redsys's test page and sees it confirmed; the check is charged", async ({
  browser,
  playwright,
}) => {
  const stamp = Date.now();
  // Its ticket and VeriFactu's record of it are the run's: `cleanInvoices` takes them away by the dish's SKU.
  snapshotSeries();
  const phoneRun = await startPhoneRun(browser, `Pay page ${stamp}`, { name: `Card dish ${stamp}`, sku: `E2E-INV-CARD${stamp}`, price: 750 });
  const { owner } = phoneRun;
  await ensureIssuer(owner);
  const customer = await browser.newContext({ locale: 'es-ES', viewport: THREE_SIZES[0] });
  const phone = await customer.newPage();
  const redsys = await playwright.request.newContext();
  let checkId = '';
  try {
    const made = await checkToPay(phoneRun, `C${stamp % 1000}`, '2');
    const code = made.code;
    checkId = made.checkId;

    // Redsys's test page answers here; the real one is never reached.
    const leftFor: string[] = [];
    await customer.route('https://sis.redsys.es/**', async (route) => {
      leftFor.push(route.request().url());
      await route.abort();
    });
    const posted: Record<string, string>[] = [];
    await customer.route('https://sis-t.redsys.es:25443/**', async (route) => {
      posted.push(Object.fromEntries(new URLSearchParams(route.request().postData() ?? '')));
      await route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Redsys</title><p>Redsys</p>' });
    });

    await phone.goto(`${A}/p/a/order/${code}`);
    const view = shown(phone).locator('[data-testid=oo-check-view]');
    await expect(view).toHaveText('Ver la cuenta · 15,00 €');
    await capturedAtEachSize(phone, 'REDSYS-F03-check-offered', 'oo-check-view');
    await phone.setViewportSize(THREE_SIZES[0]);
    await view.click();
    const lines = phone.locator('[data-testid=oo-check-lines]');
    await expect(lines).toContainText(`2× Card dish ${stamp}`);
    await expect(phone.locator('[data-testid=oo-check-total]')).toContainText('15,00 €');
    for (const size of THREE_SIZES) {
      const label = `${size.width}x${size.height}`;
      await phone.setViewportSize(size);
      await expect(phone.locator('[data-testid=oo-check-total]')).toBeVisible();
      await capturedFitting(phone, `REDSYS-F03-your-check-${label}`, label);
    }
    await phone.setViewportSize(THREE_SIZES[0]);
    const pay = phone.locator('[data-testid=oo-check-sheet-submit]').last();
    await expect(pay).toHaveText('Pagar con tarjeta · 15,00 €');
    await pay.click();
    await phone.waitForURL('https://sis-t.redsys.es:25443/sis/realizarPago', { timeout: 15_000 });

    expect(posted).toHaveLength(1);
    expect(posted[0].Ds_SignatureVersion).toBe('HMAC_SHA512_V2');
    const sent = sentToRedsys(posted[0]);
    const back = `${A}/p/a/order/${code}`;
    expect(sent).toMatchObject({ Ds_Merchant_Amount: 1500, Ds_Merchant_MerchantCode: '999008881', Ds_Merchant_UrlOK: back });

    const notice = paidNotice(sent);
    const told = await redsys.post(`${A}/p/a/notify/redsys.payment.notify`, { form: notice });
    expect([told.status(), (await told.json()).status]).toEqual([200, 'paid']);

    // Redsys sends the customer back with its fields in the address: the page reads the payment from the Hub alone.
    await phone.goto(`${back}?${new URLSearchParams(notice)}`);
    const payment = shown(phone).locator('[data-testid=oo-payment]');
    await expect(payment).toContainText('Pago confirmado');
    await expect(payment).toContainText('Pasa por caja a recoger tu tique.');
    await expect(payment).toContainText('15,00 €');
    await expect(shown(phone).locator('[data-testid=oo-check-view]')).toHaveCount(0);
    await capturedAtEachSize(phone, 'REDSYS-F04-payment-confirmed', 'oo-payment');
    expect(leftFor).toEqual([]);

    // The waiter sees the check charged, and the table free once Tables hears of it.
    const charged = await api<{ status: string }>(owner, A, 'GET', `/sale/orders/detail?order_id=${checkId}`);
    expect(charged.data.status).toBe('completed');
    relayPass();
    expect(psql(`select status from table_tablesession where order_id = '${checkId}'`)).toBe('closed');
    // Its ticket goes to the AEAT's test environment, never production's.
    const fiscal = psql(
      `select r.environment || ' ' || r.qr_url from verifactu_record r join sale_sale s on s.invoice_id = r.invoice_id where s.order_id = '${checkId}'`,
    );
    expect(fiscal, 'the online payment issued its ticket, for the AEAT’s test environment').toMatch(/^testing https:\/\/prewww2\.aeat\.es\/[^\n]*$/);
  } finally {
    // A charged check frees its table once Tables hears of it: then the run has no open check left to void.
    relayPass();
    forgetRedsys(checkId);
    cleanInvoices();
    await redsys.dispose();
    await customer.close();
    await endPhoneRun(phoneRun);
  }
});
