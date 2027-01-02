// A line of an invoice as the API gives it, for the tests: two courses at 10 € before 21 % VAT.
import type { InvoiceLineOut } from '../../../../frontend/generated/operation-types/invoice';

export const invoiceLine = (over: Partial<InvoiceLineOut> = {}): InvoiceLineOut => ({
  id: 'l1',
  position: 1,
  kind: 'item',
  description: 'Course',
  quantity: '2.000',
  unit: '',
  unit_price: '1000.00',
  discount_amount: 0,
  tax_rate: '21.00',
  surcharge_rate: '0.00',
  tax_category_key: '',
  base_amount: 2000,
  tax_amount: 420,
  total_amount: 2420,
  product_id: null,
  service_id: null,
  subtotal: null,
  ...over,
});
