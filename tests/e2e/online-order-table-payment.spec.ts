// A table's phone pays its check by card through the business's public door (REDSYS-F03, REDSYS-F04): it reads what is
// left to pay, starts the payment, whose signed form sends the customer back to the table's page, and reads how it is
// going. Redsys's own operations are not at the door: only Online orders' calls hold what they ask.
import { expect, test } from '@playwright/test';

import { A, api, psql } from './helpers';
import { endPhoneRun, newTableCode, publicCall, runTable, startPhoneRun } from './online-order-helpers';

// The key Redsys publishes for its test merchant, 999008881 terminal 001.
const TEST_MERCHANT = { merchant_code: '999008881', terminal: '001', table_payments: true };
const TEST_KEY = 'sq7HjrUOBfKmC576ILgskD5srU870gJ7';

interface Check { payable: boolean; reason: string | null; order_id: string; version: number; total: number }
interface Started { id: string; url: string; fields: Record<string, string> }

function sentToRedsys(started: Started): Record<string, unknown> {
  return JSON.parse(Buffer.from(started.fields.Ds_MerchantParameters, 'base64url').toString('utf8'));
}

test("a table's phone reads its check, starts paying it and reads how it is going", async ({ browser }) => {
  const stamp = Date.now();
  const phoneRun = await startPhoneRun(browser, `Pay ${stamp}`, { name: `Paid dish ${stamp}`, sku: `PAY${stamp}`, price: 750 });
  const { owner, phone, run } = phoneRun;
  let checkId = '';
  try {
    expect((await api(owner, A, 'POST', '/redsys/settings/key', { key: TEST_KEY })).status).toBe(200);
    expect((await api(owner, A, 'POST', '/redsys/settings', TEST_MERCHANT)).status).toBe(200);
    const tableId = await runTable(phoneRun, `P${stamp % 1000}`);
    const code = await newTableCode(owner, tableId);
    const seated = await api<{ order_id: string }>(owner, A, 'POST', '/table/sessions/open', { table_id: tableId });
    checkId = seated.data.order_id;
    const line = { order_id: checkId, product_id: run.productId, quantity: '1' };
    expect((await api(owner, A, 'POST', '/sale/orders/add_line', line)).status).toBe(200);

    await phone.goto(`${A}/p/a/order/${code}`);
    const check = await publicCall<Check>(phone, 'online_order.public.check', { code });
    expect(check.status, JSON.stringify(check.body)).toBe(200);
    expect(check.body).toMatchObject({ payable: true, reason: null, order_id: checkId, total: 750 });

    const pay = { code, order_id: checkId, version: check.body.version };
    const started = await publicCall<Started>(phone, 'online_order.public.pay', pay);
    expect(started.status, JSON.stringify(started.body)).toBe(200);
    expect(started.body.url).toBe('https://sis-t.redsys.es:25443/sis/realizarPago');
    const back = new URL(`/p/a/order/${code}`, phone.url()).href;
    expect(sentToRedsys(started.body)).toMatchObject({ Ds_Merchant_UrlOK: back, Ds_Merchant_UrlKO: back, Ds_Merchant_Amount: 750 });

    const going = await publicCall<{ status: string; amount: number }>(phone, 'online_order.public.payment', { code, id: started.body.id });
    expect([going.status, going.body.status, going.body.amount]).toEqual([200, 'unconfirmed', 750]);

    const elsewhere = { ...pay, return_path: '/p/a/order/x' };
    expect((await publicCall(phone, 'redsys.payment.start', elsewhere)).status).toBe(404);
    expect((await publicCall(phone, 'online_order.public.pay', elsewhere)).status).toBe(422);
  } finally {
    if (checkId) psql(`delete from redsys_payment where order_id = '${checkId}'`);
    psql('delete from redsys_settings');
    await endPhoneRun(phoneRun);
  }
});
