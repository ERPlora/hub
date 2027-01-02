// A pending quote of the quote screens' tests (INVOICE-F28 to F31): one line of 20 hours at 40.00 with 21 % VAT.
import type { QuoteOut } from '../../../../frontend/generated/operation-types/invoice';

export const QUOTE: QuoteOut = {
  id: 'q1',
  number: 'PRE-2026-000001',
  status: 'pending',
  expired: false,
  shown_status: 'pending',
  date: '2026-11-20',
  valid_until: '2026-12-20',
  customer_id: 'c1',
  customer_name: 'Reformas Lema SL',
  base_amount: 80000,
  tax_amount: 16800,
  total_amount: 96800,
  currency: 'EUR',
  currency_decimals: 2,
  notes: 'Materials not included',
  customer_contact: '',
  blocks: [],
  lines: [
    { position: 1, kind: 'item', description: 'Hours of work', quantity: '20.000', unit_price: '4000.00', tax_rate: '21.00', base_amount: 80000, tax_amount: 16800, total_amount: 96800, subtotal: null, invoiced_quantity: '0.000', invoice_tax_rate: null, tax_category_key: '', product_id: null, service_id: null },
  ],
  decided_at: null,
  decided_by: '',
  decided_by_platform: false,
  created_at: '2026-11-20T10:00:00Z',
  created_by: 'Ana',
  created_by_platform: false,
  invoices: [],
  template: null,
};
