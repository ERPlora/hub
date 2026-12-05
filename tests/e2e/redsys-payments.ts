import { psql } from './helpers';

export function insertPayment(orderNumber: string, status: string, receiptPending: boolean, title = ''): string {
  psql(`insert into redsys_payment (id, order_id, title, lines, amount, order_number, environment, merchant_code,
    terminal, status, response_code, authorization_code, receipt_pending, decided_by, created_at)
    values (gen_random_uuid(), gen_random_uuid(), '${title || `e2e Mesa ${orderNumber}`}', '[]', 2550, '${orderNumber}', 'test',
    '999008881', '001', '${status}', '0000', '283912', ${receiptPending}, '', now())`);
  return psql(`select id from redsys_payment where order_number = '${orderNumber}'`);
}

export function insertRefund(paymentId: string, responseCode = 'SIS0057'): string {
  psql(`insert into redsys_refund (id, payment_id, amount, reason, status, response_code, created_at, resolved_by)
    values (gen_random_uuid(), '${paymentId}', 550, 'refunded', 'failed', '${responseCode}', now(), '')`);
  return psql(`select id from redsys_refund where payment_id = '${paymentId}' and response_code = '${responseCode}'`);
}

export function forgetPayments(orderNumbers: string[]): void {
  const quoted = orderNumbers.map((number) => `'${number}'`).join(', ');
  const ours = `select id from redsys_payment where order_number in (${quoted})`;
  psql(`delete from redsys_refund where payment_id in (${ours}); delete from redsys_payment where id in (${ours})`);
}
