// «Charge» open on a table's check while the table orders from its QR: the order goes into the check by itself and the
// sheet paints the new amount, but its press never charges that amount in silence. It is refused with «The check changed
// while it was being charged…», nothing is charged, and the next press charges what is in view. Seen at the till's three
// sizes with the refusal on screen.
// flow: SALE-F01, ONLINE_ORDER-F05

import { expect, test } from '@playwright/test';

import { api } from './hub-api';
import { atEachSize, endPhoneRun, newTableCode, runTable, sendFromTable, startPhoneRun } from './online-order-helpers';
import { relayPass } from './outbox-relay';
import { psql } from './psql';
import { openCharge } from './sale-charge-helpers';
import { stamp, tillReady } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const DISH = { name: `e2e Juice ${RUN}`, sku: `E2EJ${RUN}`, price: 350 };
const CHANGED = /The check changed while it was being charged|La cuenta ha cambiado mientras se cobraba/;

test('SALE-F01: a check that grows from the table’s QR with «Charge» open is refused once, then charged as shown', async ({ browser }) => {
  const started = await startPhoneRun(browser, `e2e Terrace ${RUN}`, DISH);
  const { owner, page, phone, run } = started;
  try {
    const tableId = await runTable(started, `J${RUN}`.slice(0, 8));
    const code = await newTableCode(owner, tableId);
    const first = await sendFromTable(phone, code, { product_id: run.productId, quantity: 2 });
    expect((await api(owner, A, 'POST', '/online_order/orders/accept', { id: first.id })).status).toBe(200);
    const check = psql(`select order_id from table_tablesession where table_id = '${tableId}' and status = 'open'`);
    const methods = await api<{ rows: { id: string; type: string }[] }>(owner, A, 'GET', '/sale/payment_methods');
    const card = methods.data.rows.find((row) => row.type === 'card')!.id;

    await page.goto(`${A}/sale/pos?order=${check}`);
    await tillReady(page);
    const sheet = await openCharge(page);
    const total = sheet.locator('[data-testid=sale-checkout-total]');
    await expect(total).toContainText(/7[.,]00/);
    await sheet.locator(`[data-testid=sale-checkout-method-${card}]`).click();

    // The table orders one more from its QR while the card is being passed: it goes into the check by itself.
    await sendFromTable(phone, code, { product_id: run.productId, quantity: 1 });
    await expect(total).toContainText(/10[.,]50/);
    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    const refusal = sheet.locator('[data-testid=sale-checkout-error]');
    await expect(refusal).toContainText(CHANGED);
    expect(psql(`select status from sale_order where id = '${check}'`)).toBe('open');
    expect(psql(`select count(*) from sale_sale where order_id = '${check}'`)).toBe('0');
    await atEachSize(page, 'sale-check-grew', async () => {
      await expect(refusal).toBeVisible();
      await expect(total).toContainText(/10[.,]50/);
    });

    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    await expect(page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]')).toBeVisible();
    expect(psql(`select total from sale_sale where order_id = '${check}'`)).toBe('1050');
  } finally {
    // Tables frees a table it was charged for once the relay hands it the charge.
    relayPass();
    await endPhoneRun(started);
  }
});
