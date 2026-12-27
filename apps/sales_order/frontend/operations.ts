// Types of the operations of Sales orders for the SDK (`useLive`, `useCommand`), from apps/sales_order/schemas/.
// Written by hand: nothing generates them from `/api/openapi.json`. Keep them in step with schemas/ and with
// `frontend/generated/operations.json`. Money in cents, without VAT on the lines; quantities as the API writes them.

export type OrderStatus = 'pending' | 'invoiced' | 'cancelled';
export type Payment = 'credit' | 'cash' | 'transfer';
/** How an order's invoice is paid today, as Invoicing says it. */
export type PaymentStatus = 'due' | 'overdue' | 'paid' | 'cancelled';
export type Terms = 15 | 30 | 60;

export interface LineIn {
  product_id: string;
  boxes: number;
  /** Percent typed in the line, «5.5»; none, the one of its Price lists rule. */
  discount?: string | null;
}

export interface OrderIn {
  /** Of the attempt: the same on a retry, which answers with the order the first try saved. */
  attempt_key?: string;
  customer_id: string;
  lines: LineIn[];
  delivery_date?: string | null;
  note?: string;
}

export interface OrderRefIn {
  id?: string;
  number?: string;
}

export interface OrderPatchIn extends OrderRefIn {
  lines?: LineIn[];
  delivery_date?: string | null;
  note?: string | null;
}

export interface WeightIn {
  product_id: string;
  kilos: string;
}

export interface DeliverIn extends OrderRefIn {
  /** Of the attempt: the same on a retry, which answers with the order the first try delivered. */
  attempt_key?: string;
  customer_id?: string;
  lines?: LineIn[];
  delivery_date?: string | null;
  note?: string | null;
  /** Of a pending order, its version as the screen read it: a newer one delivers nothing (`sales_order.order_changed`). */
  order_version?: number;
  weights?: WeightIn[];
  payment: Payment;
  days?: Terms;
}

export interface OrderListIn {
  limit?: number;
  offset?: number;
  search?: string;
  status?: OrderStatus;
  customer_id?: string;
  sort?: 'created_at' | 'number' | 'customer_name' | 'delivery_date' | 'total_amount' | 'status';
  dir?: 'asc' | 'desc';
}

export interface LineOut {
  id: string;
  product_id: string;
  name: string;
  sku: string;
  unit: string;
  boxes: number;
  weighed: boolean;
  box_weight: string | null;
  kilos: string | null;
  /** Without VAT, per `price_quantity` boxes or per kilo, before the discount. */
  unit_price: number;
  /** The boxes `unit_price` is for: those the product is priced for (a hundred screws); one box, or a kilo, for most. */
  price_quantity: string;
  discount: string;
  /** The Price lists rule the discount comes from; empty when it was typed or there is none. */
  rule: string;
  /** Whether the discount was typed in the line: it stays when the order is changed, also a 0. */
  discount_typed: boolean;
  /** The VAT, without the equivalence surcharge. */
  tax_rate: string;
  /** The equivalence surcharge its tax category adds on top of the VAT; «0.00» without one. */
  surcharge_rate: string;
  tax_category_key: string;
  amount: number;
}

export interface RateOut {
  rate: string;
  /** The equivalence surcharge on the same base, closed apart from the VAT; «0.00» and 0 without one. */
  surcharge_rate: string;
  base: number;
  tax: number;
  surcharge: number;
  estimated: boolean;
}

export interface OrderRow {
  id: string;
  number: string;
  status: OrderStatus;
  customer_id: string;
  /** Empty once the customer's personal data was erased. */
  customer_name: string;
  taken_by_name: string;
  created_at: string;
  delivery_date: string;
  total_amount: number;
  estimated: boolean;
  invoice_number: string;
}

export interface OrderOut extends OrderRow {
  note: string;
  base_amount: number;
  tax_amount: number;
  to_weigh: number;
  invoice_id: string | null;
  payment: Payment | '';
  due_date: string | null;
  /** None before it is invoiced, or for whoever does not see its invoice. */
  payment_status: PaymentStatus | null;
  updated_at: string;
  /** Of a pending order, whether the VAT of a line changed since it was taken: its figures are today's, its invoice's. */
  tax_changed: boolean;
  /** Goes up with each change of its lines, delivery or note. */
  version: number;
  lines: LineOut[];
  rates: RateOut[];
}

export interface OrderPage {
  rows: OrderRow[];
  total: number;
  limit: number;
  offset: number;
}

export interface CustomersIn {
  search?: string;
  customer_id?: string;
  limit?: number;
  offset?: number;
}

export interface CustomerRow {
  id: string;
  name: string;
  tax_id: string;
  city: string;
  last_order_at: string | null;
  /** `null` for whoever does not see invoices. */
  owed: number | null;
  overdue: number | null;
  overdue_count: number | null;
}

export interface CustomersOut {
  rows: CustomerRow[];
  total: number;
  limit: number;
  offset: number;
  recent: CustomerRow[];
}

export interface ProductRow {
  product_id: string;
  name: string;
  sku: string;
  category_ids: string[];
  unit: string;
  weighed: boolean;
  /** Kilos of a box, of one sold by weight. */
  box_weight: string | null;
  /** Without VAT: per `price_quantity` boxes, or per kilo of one sold by weight; `null` while it has no tax rule. */
  price: number | null;
  /** The boxes `price` is for: those the product is priced for (a hundred screws); one box, or a kilo, for most. */
  price_quantity: string;
  /** Percent the Price lists rule for its boxes takes off the line; «0.00» without one. */
  discount: string;
  /** That rule's name. */
  rule: string | null;
  tax_rate: string | null;
  /** The equivalence surcharge its tax category adds on top of the VAT; «0.00» without one. */
  surcharge_rate: string | null;
  /** Of one that cannot be ordered yet, the tax rule it misses, in a sentence; empty for any other. */
  no_tax_rule: string;
  tax_category_key: string;
  tracks_stock: boolean;
  /** Boxes, or kilos of one sold by weight. */
  stock: string;
  low_stock: boolean;
  out_of_stock: boolean;
  last_boxes: number | null;
  image_url: string;
}

/** A row that can be ordered: priced for the customer, with its tax rule in place. */
export type PricedRow = ProductRow & { price: number; tax_rate: string; surcharge_rate: string };

export const isPriced = (row: ProductRow): row is PricedRow => row.price !== null && row.tax_rate !== null && row.surcharge_rate !== null;

export interface LastOrder {
  id: string;
  number: string;
  created_at: string;
  lines: { product_id: string; boxes: number }[];
}

export interface UsualOut {
  price_list: string | null;
  last_order: LastOrder | null;
  rows: ProductRow[];
}

export interface CatalogIn {
  customer_id: string;
  search?: string;
  category_id?: string;
  limit?: number;
  offset?: number;
}

export interface CatalogOut {
  price_list: string | null;
  rows: ProductRow[];
  total: number;
  limit: number;
  offset: number;
  categories: { id: string; name: string }[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sales_order.order.list': { input: OrderListIn; output: OrderPage };
    'sales_order.order.get': { input: OrderRefIn; output: OrderOut };
    'sales_order.order.customers': { input: CustomersIn; output: CustomersOut };
    'sales_order.order.usual': { input: { customer_id: string }; output: UsualOut };
    'sales_order.order.catalog': { input: CatalogIn; output: CatalogOut };
    'sales_order.order.prices': { input: { customer_id: string; product_ids: string[]; boxes: number[] }; output: { rows: ProductRow[] } };
    'sales_order.order.create': { input: OrderIn; output: OrderOut };
    'sales_order.order.update': { input: OrderPatchIn; output: OrderOut };
    'sales_order.order.cancel': { input: OrderRefIn; output: OrderOut };
    'sales_order.order.deliver': { input: DeliverIn; output: OrderOut };
  }
}
