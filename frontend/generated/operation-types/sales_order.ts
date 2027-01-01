// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface CatalogIn {
  limit?: number;
  offset?: number;
  /** The customer's card id (Customers): customer.customer.list finds it by name or tax ID. */
  customer_id: string;
  /** Part of the product's name or SKU. */
  search?: string | null;
  /** Only the products of this category of Inventory. */
  category_id?: string | null;
}

export interface CatalogOut {
  /** The name of the price list that prices this customer, if any. */
  price_list: string | null;
  rows: ProductRow[];
  total: number;
  limit: number;
  offset: number;
  /** The categories of Inventory, in their order. */
  categories: CategoryRow[];
}

export interface CategoryRow {
  id: string;
  name: string;
}

export interface CustomerRow {
  id: string;
  name: string;
  tax_id: string;
  city: string;
  /** When their last order that is not cancelled was taken. */
  last_order_at: string | null;
  /** What they still owe: their invoices issued and not paid, in cents; null for whoever does not see invoices. */
  owed: number | null;
  /** The part of it already past its due date, in cents; null as owed. */
  overdue: number | null;
  /** How many of their invoices are past their due date; null as owed. */
  overdue_count: number | null;
}

export interface CustomersIn {
  limit?: number;
  offset?: number;
  /** Part of the customer's name, tax ID or company. */
  search?: string | null;
  /** Only this customer card. */
  customer_id?: string | null;
}

export interface CustomersOut {
  rows: CustomerRow[];
  total: number;
  limit: number;
  offset: number;
  /** The three customers with the most recent orders. */
  recent: CustomerRow[];
}

/** A pending order (its id or number), or a new one (its customer and lines), saved in the same step; with its lines too, a pending order is changed to them first. */
export interface DeliverIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** A pending order's id. */
  id?: string | null;
  /** For a new order: The customer's card id (Customers): customer.customer.list finds it by name or tax ID. */
  customer_id?: string | null;
  /** A pending order's number (P-2026-0142). */
  number?: string | null;
  lines?: LineIn[] | null;
  /** The day it is delivered (YYYY-MM-DD), today or later; left out, the next weekday. */
  delivery_date?: string | null;
  /** A note for the delivery. */
  note?: string | null;
  /** Of a pending order, its version as the screen read it: a newer one delivers nothing. */
  order_version?: number | null;
  /** The real kilos of every line sold by weight. */
  weights?: WeightIn[];
  /** How it is paid: credit (the invoice falls due in «days»), cash or transfer (paid now). */
  payment: 'credit' | 'cash' | 'transfer';
  /** On credit, the days the invoice falls due in: 15, 30 or 60. */
  days?: 15 | 30 | 60;
}

export interface LastOrder {
  id: string;
  number: string;
  created_at: string;
  lines: LastOrderLine[];
}

export interface LastOrderLine {
  product_id: string;
  boxes: number;
}

export interface LineIn {
  /** The product's id in Inventory. */
  product_id: string;
  /** How many boxes: the product is the box. */
  boxes: number;
  /** Discount typed for the line, % (0 to 100); none, the one of the Price lists rule for its boxes, if any. */
  discount?: number | string | null;
}

export interface LineOut {
  id: string;
  product_id: string;
  name: string;
  sku: string;
  /** The product's unit of measure. */
  unit: string;
  boxes: number;
  /** Sold by weight: its price is per kilo. */
  weighed: boolean;
  /** Of a line sold by weight, the kilos of a box, more or less. */
  box_weight: string | null;
  /** Of a line sold by weight, its real kilos once weighed. */
  kilos: string | null;
  /** Without VAT, per price_quantity boxes or per kilo, before the discount, in cents. */
  unit_price: number;
  /** The boxes that price is for: those the product is priced for (a hundred screws); one box, or a kilo, for most. */
  price_quantity: string;
  discount: string;
  /** The Price lists rule the discount comes from; empty when it was typed or there is none. */
  rule: string;
  /** Whether the discount was typed in the line: it stays when the order is changed, also a 0. */
  discount_typed: boolean;
  /** Its VAT, %, without the equivalence surcharge. */
  tax_rate: string;
  /** The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one. */
  surcharge_rate: string;
  tax_category_key: string;
  /** Without VAT, after the discount, in cents; estimated while it waits to be weighed. */
  amount: number;
}

export interface OrderIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The customer's card id (Customers): customer.customer.list finds it by name or tax ID. */
  customer_id: string;
  /** The lines, 1 to 100, each a product (its id in Inventory: inventory.product.list finds it) and its boxes; a product goes on one line. */
  lines: LineIn[];
  /** The day it is delivered (YYYY-MM-DD), today or later; left out, the next weekday. */
  delivery_date?: string | null;
  /** A note for the delivery. */
  note?: string;
}

export interface OrderListIn {
  limit?: number;
  offset?: number;
  /** Part of the order's number or of its customer's name. */
  search?: string | null;
  /** Only those in this status: pending, invoiced or cancelled. */
  status?: 'pending' | 'invoiced' | 'cancelled' | null;
  /** Only those of this customer card. */
  customer_id?: string | null;
  /** Column to sort by. */
  sort?: 'created_at' | 'number' | 'customer_name' | 'delivery_date' | 'total_amount' | 'status';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface OrderOut {
  id: string;
  number: string;
  status: 'pending' | 'invoiced' | 'cancelled';
  customer_id: string;
  customer_name: string;
  /** The sales rep who took it. */
  taken_by_name: string;
  created_at: string;
  delivery_date: string;
  /** With VAT, in cents. */
  total_amount: number;
  /** Some line still waits for its real kilos: the total is an estimate. */
  estimated: boolean;
  invoice_number: string;
  note: string;
  base_amount: number;
  tax_amount: number;
  /** Lines sold by weight still without their real kilos. */
  to_weigh: number;
  /** Of a pending order, whether the VAT of a line changed since it was taken: its figures are those of today's VAT, the one its invoice will take. */
  tax_changed: boolean;
  invoice_id: string | null;
  payment: 'credit' | 'cash' | 'transfer' | '';
  due_date: string | null;
  /** How its invoice is paid today, as Invoicing says it: due (by due_date), overdue, paid, or cancelled (rectified whole). None before it is invoiced, or for whoever does not see its invoice. */
  payment_status: 'due' | 'overdue' | 'paid' | 'cancelled' | null;
  updated_at: string;
  /** Goes up with each change of its lines, delivery or note: send it to deliver it. */
  version: number;
  lines: LineOut[];
  rates: RateOut[];
}

/** Only what is sent changes; the lines sent replace all of them. */
export interface OrderPatchIn {
  /** The order's id. */
  id?: string | null;
  /** The order's number (P-2026-0142), when its id is not known. */
  number?: string | null;
  lines?: LineIn[] | null;
  /** The day it is delivered (YYYY-MM-DD), today or later; left out, the next weekday. */
  delivery_date?: string | null;
  /** A note for the delivery; empty removes it. */
  note?: string | null;
}

/** An order, by its id or by its number (P-2026-0142), as a person says it; the id wins. */
export interface OrderRefIn {
  /** The order's id. */
  id?: string | null;
  /** The order's number (P-2026-0142), when its id is not known. */
  number?: string | null;
}

export interface OrderRow {
  id: string;
  number: string;
  status: 'pending' | 'invoiced' | 'cancelled';
  customer_id: string;
  customer_name: string;
  /** The sales rep who took it. */
  taken_by_name: string;
  created_at: string;
  delivery_date: string;
  /** With VAT, in cents. */
  total_amount: number;
  /** Some line still waits for its real kilos: the total is an estimate. */
  estimated: boolean;
  invoice_number: string;
}

export interface Page_OrderRow_ {
  rows: OrderRow[];
  total: number;
  limit: number;
  offset: number;
}

export interface PricesIn {
  /** The customer's card id (Customers): customer.customer.list finds it by name or tax ID. */
  customer_id: string;
  /** The products to price. */
  product_ids: string[];
  /** The boxes of each of those products, in the same order: a volume price applies from its quantity. */
  boxes: number[];
}

export interface PricesOut {
  /** Each of those products still on sale, priced for this customer for its boxes, in order. */
  rows: ProductRow[];
}

export interface ProductRow {
  product_id: string;
  name: string;
  sku: string;
  category_ids: string[];
  /** The product's unit of measure. */
  unit: string;
  /** Sold by weight: ordered in boxes, priced and invoiced by the kilo. */
  weighed: boolean;
  /** Of one sold by weight, the kilos of a box, more or less. */
  box_weight: string | null;
  /** What this customer pays, without VAT, per price_quantity boxes (per kilo if sold by weight), in cents; none while no tax rule applies to its tax category here (no_tax_rule). */
  price: number | null;
  /** The boxes that price is for: those the product is priced for (a hundred screws); one box, or a kilo, for most. */
  price_quantity: string;
  /** What the Price lists rule for its boxes takes off the line, %; 0 without one. */
  discount: string;
  /** That rule's name; none without one. */
  rule: string | null;
  /** Its VAT, %; none without a tax rule for its category. */
  tax_rate: string | null;
  /** The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one, none without a tax rule for its category. */
  surcharge_rate: string | null;
  /** Of one that cannot be ordered yet, the tax rule it misses in Taxes › Rules, in a sentence; empty for any other. */
  no_tax_rule: string;
  tax_category_key: string;
  tracks_stock: boolean;
  /** What is left: boxes, or kilos of one sold by weight. */
  stock: string;
  /** It tracks its stock and is at its minimum or below, with some left. */
  low_stock: boolean;
  /** It tracks its stock and none is left: it can be ordered all the same. */
  out_of_stock: boolean;
  /** The boxes of it this customer ordered last time; none if never. */
  last_boxes: number | null;
  image_url: string;
}

export interface RateOut {
  rate: string;
  /** The base without VAT at this rate, in cents. */
  base: number;
  /** The VAT at this rate, in cents. */
  tax: number;
  estimated: boolean;
  /** The equivalence surcharge on the same base, %; 0 without one. */
  surcharge_rate: string;
  /** That surcharge, in cents, closed apart from the VAT. */
  surcharge: number;
}

export interface UsualIn {
  /** The customer's card id (Customers): customer.customer.list finds it by name or tax ID. */
  customer_id: string;
}

export interface UsualOut {
  /** The name of the price list that prices this customer, if any. */
  price_list: string | null;
  /** Their last order that is not cancelled. */
  last_order: LastOrder | null;
  /** What they have ordered, the most ordered first, up to a hundred. */
  rows: ProductRow[];
}

export interface WeightIn {
  /** The product of a line sold by weight. */
  product_id: string;
  /** Its real kilos, as weighed. */
  kilos: number | string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** An order, by its id or by its number (P-2026-0142), as a person says it; the id wins. */
    'sales_order.order.cancel': { input: OrderRefIn; output: OrderOut };
    /** The products a customer can order, by category or by part of their name or SKU: each at the price that customer pays, without VAT, with its VAT, its stock and the boxes they ordered last time. */
    'sales_order.order.catalog': { input: CatalogIn; output: CatalogOut };
    'sales_order.order.create': { input: OrderIn; output: OrderOut };
    /** The customers an order can be taken for, by part of their name, tax ID or company: each with the day of their last order and what they still owe, overdue apart; and the three who ordered last. */
    'sales_order.order.customers': { input: CustomersIn; output: CustomersOut };
    /** A pending order (its id or number), or a new one (its customer and lines), saved in the same step; with its lines too, a pending order is changed to them first. */
    'sales_order.order.deliver': { input: DeliverIn; output: OrderOut };
    /** An order, by its id or by its number (P-2026-0142), as a person says it; the id wins. */
    'sales_order.order.get': { input: OrderRefIn; output: OrderOut };
    /** The sales orders, the newest first, by part of their number or their customer's name, by status (pending, invoiced or cancelled) or by customer: each with its delivery day, its sales rep, its total with VAT and its invoice. */
    'sales_order.order.list': { input: OrderListIn; output: Page_OrderRow_ };
    /** What given products cost a customer for a number of boxes of each, volume prices and Price lists discounts included, without VAT; one that is no longer sold or has no tax rule is left out. */
    'sales_order.order.prices': { input: PricesIn; output: PricesOut };
    /** Only what is sent changes; the lines sent replace all of them. */
    'sales_order.order.update': { input: OrderPatchIn; output: OrderOut };
    /** What a customer usually orders, the most ordered first, at the price they pay today, and their last order that was not cancelled, with its boxes, to repeat it. */
    'sales_order.order.usual': { input: UsualIn; output: UsualOut };
  }
}
