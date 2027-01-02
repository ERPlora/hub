// What `sale.refund.options` answers for a sale of one euro in cash, with nothing refunded yet.
import type { RefundOptionsOut } from '../../../../frontend/generated/operation-types/sale';

export const REFUND_OPTIONS: RefundOptionsOut = {
  sale_id: 's1',
  number: '20261014-0007',
  status: 'completed',
  currency: 'EUR',
  currency_decimals: 2,
  total: 100,
  refunded_total: 0,
  refundable_total: 100,
  tenders: [{ payment_id: 'p1', position: 1, method_id: 'm1', method_name: 'Cash', method_type: 'cash', charged: 100, refunded: 0, remaining: 100, refundable: true, reason: '' }],
  lines: [],
  also_returned: [],
};
