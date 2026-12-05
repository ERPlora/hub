// What the Redsys specs do alike: the public test terminal of Redsys on `a`, a table of the run with its open check to
// pay, and the run's payments written straight in the database (as a charge or a refused refund leaves them) and
// removed after it.
import { expect } from '@playwright/test';

import { A, api, psql } from './helpers';
import { newTableCode, type PhoneRun, runTable } from './online-order-helpers';

// The key Redsys publishes for its test merchant, 999008881 terminal 001.
export const TEST_MERCHANT = { merchant_code: '999008881', terminal: '001', table_payments: true };
export const TEST_KEY = 'sq7HjrUOBfKmC576ILgskD5srU870gJ7';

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
