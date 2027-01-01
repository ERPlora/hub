import type { PaymentOut, PaymentRowOut, ReceiptOut } from '../../../../frontend/generated/operation-types/redsys';
import { LETTERHEAD, saleOut } from '../../../sale/frontend/components/document/__tests__/fixtures';

export const PAID: PaymentRowOut = {
  id: 'p1',
  created_at: '2026-12-05T12:30:00Z',
  title: 'Table 4',
  amount: 2550,
  refunded: 0,
  order_number: '261200000001',
  status: 'paid',
  sale_id: 's1',
  receipt_pending: true,
  receipt: 'pending',
};

export const UNCONFIRMED: PaymentRowOut = {
  ...PAID,
  id: 'p2',
  title: 'Table 8',
  order_number: '261200000002',
  status: 'unconfirmed',
  sale_id: null,
  receipt_pending: false,
  receipt: null,
};

export const REFUND_PENDING: PaymentRowOut = {
  ...PAID,
  id: 'p3',
  title: 'Table 12',
  status: 'refund_pending',
  receipt_pending: false,
  receipt: 'printed',
};

export const REFUND = {
  id: 'r1',
  amount: 550,
  reason: 'refunded' as const,
  status: 'failed' as const,
  response_code: 'SIS0057',
  created_at: '2026-12-05T12:35:00Z',
  resolved_by: '',
  resolved_by_platform: false,
  resolved_at: null,
};

export const DETAIL: PaymentOut = {
  ...PAID,
  lines: [
    {
      id: 'l1',
      name: 'Menu of the day',
      quantity: '2.000',
      unit: 'ud',
      modifiers: ['No salt'],
      components: [],
      is_child: false,
      amount: 2550,
    },
  ],
  discount: 0,
  authorization_code: '283912',
  environment: 'test',
  sale: { id: 's1', number: '20261205-0001', opens: true },
  refunds: [REFUND],
  decided_by: 'Ana',
  decided_by_platform: false,
  decided_at: '2026-12-05T12:40:00Z',
};

export const RECEIPT: ReceiptOut = {
  id: 'p1',
  duplicate: false,
  sale: { ...saleOut({ receipt_code: '20261014-0007-K7Q2M9XD3FPA' }), printed: null, voided_by_platform: false, created_by_platform: false },
  letterhead: LETTERHEAD,
  settings: { receipt_footer: 'Thank you for coming!' },
  record: { qr_svg: 'data:image/svg+xml;base64,PHN2Zy8+', qr_url: 'https://prewww2.aeat.es/x', csv: 'A-CSV' },
};

export const pageOf = (rows: PaymentRowOut[]) => ({ rows, total: rows.length, limit: 50, offset: 0 });
