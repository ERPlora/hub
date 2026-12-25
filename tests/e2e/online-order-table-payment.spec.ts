// A table's phone pays its check by card through the business's public door (REDSYS-F03, REDSYS-F04): it reads what is
// left to pay, starts the payment, whose signed form sends the customer back to the table's page, and reads how it is
// going. Redsys's own operations are not at the door: only Online orders' calls hold what they ask. On the table's page,
// the customer sees the check, pays it on Redsys's test page (answered here: nothing leaves for the Internet, and the real
// Redsys is never reached), Redsys's signed notice charges it and, back at the table, «Your payment» says it is confirmed.
// A payment the bank has not confirmed two minutes after it started says so at once, also on a page reloaded later.
import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanInvoices, ensureIssuer, snapshotSeries } from './invoice-helpers';
import { endPhoneRun, publicCall, startPhoneRun, yourCheckAtEachSize } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { checkToPay, forgetRedsys, paidNotice, sentToRedsys, standInForRedsys } from './redsys-payments';
import { capturedAtEachSize, THREE_SIZES } from './screen';

interface Check { payable: boolean; reason: string | null; order_id: string; version: number; total: number }
interface Started { id: string; url: string; fields: Record<string, string> }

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

    const { leftFor, posted } = await standInForRedsys(customer);

    await phone.goto(`${A}/p/a/order/${code}`);
    const view = shown(phone).locator('[data-testid=oo-check-view]');
    await expect(view).toHaveText('Ver la cuenta · 15,00 €');
    await capturedAtEachSize(phone, 'REDSYS-F03-check-offered', 'oo-check-view');
    await phone.setViewportSize(THREE_SIZES[0]);
    await view.click();
    const lines = phone.locator('[data-testid=oo-check-lines]');
    await expect(lines).toContainText(`2× Card dish ${stamp}`);
    await expect(phone.locator('[data-testid=oo-check-total]')).toContainText('15,00 €');
    await yourCheckAtEachSize(phone, 'REDSYS-F03-your-check');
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

test('REDSYS-F04: reloaded minutes after a payment the bank has not confirmed, the page says at once to check with the staff', async ({
  browser,
}) => {
  const stamp = Date.now();
  const phoneRun = await startPhoneRun(browser, `Late ${stamp}`, { name: `Late dish ${stamp}`, sku: `LATE${stamp}`, price: 750 });
  const customer = await browser.newContext({ locale: 'es-ES', viewport: THREE_SIZES[0] });
  const phone = await customer.newPage();
  let checkId = '';
  try {
    const made = await checkToPay(phoneRun, `L${stamp % 1000}`, '1');
    checkId = made.checkId;
    await phone.goto(`${A}/p/a/order/${made.code}`);
    const check = await publicCall<Check>(phone, 'online_order.public.check', { code: made.code });
    const pay = { code: made.code, order_id: checkId, version: check.body.version };
    const started = await publicCall<Started>(phone, 'online_order.public.pay', pay);
    expect(started.status, JSON.stringify(started.body)).toBe(200);
    // Started three minutes ago and never confirmed; the tab keeps it as paying from the page does.
    psql(`update redsys_payment set created_at = now() - interval '3 minutes' where id = '${started.body.id}'`);
    await phone.evaluate(([key, id]) => sessionStorage.setItem(key, id), [`online_order.payment.${made.code}`, started.body.id]);

    await phone.reload();
    const status = shown(phone).locator('[data-testid=oo-payment-status]');
    await expect(status).toHaveAttribute('data-status', 'unconfirmed');
    await expect(status).toContainText('Aún no tenemos la confirmación de tu banco. Compruébalo con el personal antes de volver a pagar.', {
      timeout: 10_000,
    });
    await capturedAtEachSize(phone, 'REDSYS-F04-late-after-reload', 'oo-payment');
  } finally {
    forgetRedsys(checkId);
    await customer.close();
    await endPhoneRun(phoneRun);
  }
});
