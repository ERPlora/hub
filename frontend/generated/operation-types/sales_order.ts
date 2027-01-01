// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface CatalogIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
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
  /** The products of this page, by name, each priced for one box. */
  rows: ProductRow[];
  /** How many products there are, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The products skipped before this page. */
  offset: number;
  /** The categories of Inventory, in their order. */
  categories: CategoryRow[];
}

export interface CategoryRow {
  /** The category, in Inventory. */
  id: string;
  /** Its name. */
  name: string;
}

export interface CustomerRow {
  /** The customer's card, in Customers. */
  id: string;
  /** The customer's name. */
  name: string;
  /** Their tax ID; empty without one. */
  tax_id: string;
  /** Their town; empty without one. */
  city: string;
  /** When their last order that is not cancelled was taken: date and time, with its time zone; none if they never ordered. */
  last_order_at: string | null;
  /** What they still owe: their invoices issued and not paid, VAT included, in cents; null for whoever does not see invoices. */
  owed: number | null;
  /** The part of it already past its due date, in cents; null as owed. */
  overdue: number | null;
  /** How many of their invoices are past their due date; null as owed. */
  overdue_count: number | null;
}

export interface CustomersIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the customer's name, tax ID or company. */
  search?: string | null;
  /** Only this customer card. */
  customer_id?: string | null;
}

export interface CustomersOut {
  /** The customers of this page, by name. */
  rows: CustomerRow[];
  /** How many customers there are, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The customers skipped before this page. */
  offset: number;
  /** The three customers with the most recent orders; empty when one customer_id is asked for. */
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
  /** The lines, 1 to 100, each a product (its id in Inventory: inventory.product.list finds it) and its boxes; a product goes on one line. A new order needs them; on a pending order they replace all the ones it has, and left out it keeps them. */
  lines?: LineIn[] | null;
  /** The day it is delivered (YYYY-MM-DD), today or later; left out, a pending order keeps the one it has and a new one takes the next weekday. */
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
  /** The order. */
  id: string;
  /** Its number (P-2026-0142). */
  number: string;
  /** When it was taken: date and time, with its time zone. */
  created_at: string;
  /** What it ordered, to send as the lines of a new order. */
  lines: LastOrderLine[];
}

export interface LastOrderLine {
  /** The product, in Inventory; one no longer sold has no row in rows. */
  product_id: string;
  /** The boxes ordered of it. */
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
  /** The line. */
  id: string;
  /** Its product, in Inventory. */
  product_id: string;
  /** The product's name when the line was priced. */
  name: string;
  /** The product's SKU when the line was priced; empty without one. */
  sku: string;
  /** The product's unit of measure. */
  unit: string;
  /** How many boxes were ordered. */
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
  /** What is taken off the line, %; 0 without a discount. */
  discount: string;
  /** The Price lists rule the discount comes from; empty when it was typed or there is none. */
  rule: string;
  /** Whether the discount was typed in the line: it stays when the order is changed, also a 0. */
  discount_typed: boolean;
  /** Its VAT, %, without the equivalence surcharge. */
  tax_rate: string;
  /** The equivalence surcharge its tax category adds on top of the VAT, %; 0 without one. */
  surcharge_rate: string;
  /** Its tax category's key, in Taxes. */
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
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the order's number or of its customer's name. */
  search?: string | null;
  /** Only those in this status. pending: saved and still to deliver, without an invoice; invoiced: delivered, with its invoice issued; cancelled: called off before its delivery, without an invoice. */
  status?: 'pending' | 'invoiced' | 'cancelled' | null;
  /** Only the orders of this customer. The customer's card id (Customers): customer.customer.list finds it by name or tax ID. */
  customer_id?: string | null;
  /** Column to sort by. */
  sort?: 'created_at' | 'number' | 'customer_name' | 'delivery_date' | 'total_amount' | 'status';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface OrderOut {
  /** The order. */
  id: string;
  /** Its number (P-2026-0142). */
  number: string;
  /** pending: saved and still to deliver, without an invoice; invoiced: delivered, with its invoice issued; cancelled: called off before its delivery, without an invoice. */
  status: 'pending' | 'invoiced' | 'cancelled';
  /** Its customer's card, in Customers. */
  customer_id: string;
  /** The customer's name when it was taken; empty once their personal data is erased. */
  customer_name: string;
  /** The sales rep who took it. */
  taken_by_name: string;
  /** When it was taken: date and time, with its time zone. */
  created_at: string;
  /** The day it is to be delivered (YYYY-MM-DD). */
  delivery_date: string;
  /** What the customer pays, VAT and surcharge included, in cents. */
  total_amount: number;
  /** Some line still waits for its real kilos: the total is an estimate. */
  estimated: boolean;
  /** The number of the invoice its delivery issued; empty until it is invoiced. */
  invoice_number: string;
  /** The note for the delivery; empty: none. */
  note: string;
  /** Its total without VAT, in cents. */
  base_amount: number;
  /** Its VAT, with the equivalence surcharge, in cents. */
  tax_amount: number;
  /** Lines sold by weight still without their real kilos. */
  to_weigh: number;
  /** Of a pending order, whether the VAT of a line changed since it was taken: its figures are those of today's VAT, the one its invoice will take. */
  tax_changed: boolean;
  /** Its invoice, in Invoicing; none until it is invoiced. */
  invoice_id: string | null;
  /** How it is paid: credit (by due_date), cash or transfer (paid on delivery); empty until it is invoiced. */
  payment: 'credit' | 'cash' | 'transfer' | '';
  /** The day its invoice is due (YYYY-MM-DD); none when it has none. */
  due_date: string | null;
  /** How its invoice is paid today, as Invoicing says it: due (by due_date), overdue, paid, or cancelled (rectified whole). None before it is invoiced, or for whoever does not see its invoice. */
  payment_status: 'due' | 'overdue' | 'paid' | 'cancelled' | null;
  /** When it last changed: date and time, with its time zone. */
  updated_at: string;
  /** Goes up with each change of its lines, delivery or note: send it to deliver it. */
  version: number;
  /** Its lines, in their order. */
  lines: LineOut[];
  /** Its VAT, closed once per rate, the highest first. */
  rates: RateOut[];
}

/** Only what is sent changes; the lines sent replace all of them. */
export interface OrderPatchIn {
  /** The order's id. */
  id?: string | null;
  /** The order's number (P-2026-0142), when its id is not known. */
  number?: string | null;
  /** The lines, 1 to 100, each a product (its id in Inventory: inventory.product.list finds it) and its boxes; a product goes on one line. They replace all the ones the order has; left out, it keeps them. */
  lines?: LineIn[] | null;
  /** The new day it is delivered (YYYY-MM-DD), today or later; left out, it keeps the one it has. */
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
  /** The order. */
  id: string;
  /** Its number (P-2026-0142). */
  number: string;
  /** pending: saved and still to deliver, without an invoice; invoiced: delivered, with its invoice issued; cancelled: called off before its delivery, without an invoice. */
  status: 'pending' | 'invoiced' | 'cancelled';
  /** Its customer's card, in Customers. */
  customer_id: string;
  /** The customer's name when it was taken; empty once their personal data is erased. */
  customer_name: string;
  /** The sales rep who took it. */
  taken_by_name: string;
  /** When it was taken: date and time, with its time zone. */
  created_at: string;
  /** The day it is to be delivered (YYYY-MM-DD). */
  delivery_date: string;
  /** What the customer pays, VAT and surcharge included, in cents. */
  total_amount: number;
  /** Some line still waits for its real kilos: the total is an estimate. */
  estimated: boolean;
  /** The number of the invoice its delivery issued; empty until it is invoiced. */
  invoice_number: string;
}

export interface Page_OrderRow_ {
  /** The rows of this page. */
  rows: OrderRow[];
  /** How many there are, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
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
  /** The product, in Inventory. */
  product_id: string;
  /** Its name. */
  name: string;
  /** Its SKU; empty without one. */
  sku: string;
  /** Its categories, in Inventory. */
  category_ids: string[];
  /** The product's unit of measure. */
  unit: string;
  /** Sold by weight: ordered in boxes, priced and invoiced by the kilo. */
  weighed: boolean;
  /** Of one sold by weight, the kilos of a box, more or less. */
  box_weight: string | null;
  /** This customer's price before discount, without VAT, per price_quantity boxes (per kilo if sold by weight), in cents; none while no tax rule applies to its tax category here (no_tax_rule). */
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
  /** Its tax category's key, in Taxes. */
  tax_category_key: string;
  /** Whether Inventory counts its stock. */
  tracks_stock: boolean;
  /** What is left: boxes, or kilos of one sold by weight. */
  stock: string;
  /** It tracks its stock and is at its minimum or below, with some left. */
  low_stock: boolean;
  /** It tracks its stock and none is left: it can be ordered all the same. */
  out_of_stock: boolean;
  /** The boxes of it this customer ordered last time; none if never. */
  last_boxes: number | null;
  /** Where its photo is served; empty: it has none. */
  image_url: string;
}

export interface RateOut {
  /** The VAT rate, %, without the equivalence surcharge. */
  rate: string;
  /** The base without VAT at this rate, in cents. */
  base: number;
  /** The VAT at this rate, in cents. */
  tax: number;
  /** Some line at this rate still waits for its real kilos: its figures are an estimate. */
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
  /** The last order they made that is not cancelled, delivered or not; none if they never ordered. */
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
    /** Cancels a sales order still pending delivery. It cannot be undone: it stays in the list as cancelled. An invoiced one cannot be cancelled: its invoice is corrected in Invoicing. */
    'sales_order.order.cancel': { input: OrderRefIn; output: OrderOut };
    /** The products a customer can order, by category or by part of their name or SKU, each at the price that customer pays. The price is that of one box, without VAT, and comes with its VAT rate, its stock and the boxes the customer ordered last time; sales_order.order.prices prices several boxes. */
    'sales_order.order.catalog': { input: CatalogIn; output: CatalogOut };
    /** Saves a new sales order of a customer, pending delivery: each line a product and its boxes, priced with the price list of today, without VAT. A line without a discount takes the one of the Price lists rule for its boxes. Without delivery_date it is delivered the next weekday. It issues no invoice: sales_order.order.deliver does. */
    'sales_order.order.create': { input: OrderIn; output: OrderOut };
    /** The customers an order can be taken for, by part of their name, tax ID or company, and the three who ordered last. Each has the day of their last order and what they still owe, with the overdue part apart. */
    'sales_order.order.customers': { input: CustomersIn; output: CustomersOut };
    /** Delivers a sales order and issues its invoice in one step: a pending order by its number, or a new one by its customer and lines. On credit, the invoice falls due in 15, 30 or 60 days (days) and stays unpaid; by cash or transfer, it is marked paid. Every line sold by weight needs its real kilos (weights). Inventory lowers the stock. An issued invoice is never edited. */
    'sales_order.order.deliver': { input: DeliverIn; output: OrderOut };
    /** One sales order, by its number or its id: its customer, days, sales rep, note, lines, VAT by rate, total and status. A line has its boxes, the kilos of what is sold by weight, its price without VAT, its discount and its amount. Once invoiced it also has its invoice and how it is paid. */
    'sales_order.order.get': { input: OrderRefIn; output: OrderOut };
    /** Lists the sales orders, the newest first, by part of their number or their customer's name, by status or by customer. Each has its delivery day, its sales rep, its total with VAT and its invoice; the whole order is sales_order.order.get. By customer, the first one is their latest order, a cancelled one too; to repeat what they last ordered, sales_order.order.usual. */
    'sales_order.order.list': { input: OrderListIn; output: Page_OrderRow_ };
    /** What given products cost a customer for a number of boxes of each, without VAT. The price is the volume one those boxes reach and, apart, comes the discount of its Price lists rule. A product that is no longer sold or has no tax rule is left out. It saves nothing. */
    'sales_order.order.prices': { input: PricesIn; output: PricesOut };
    /** Changes a sales order still pending delivery: its lines, its delivery day or its note. The lines sent replace all the ones it has, so every line that stays is sent too (sales_order.order.get gives them), with a discount only where it was typed (discount_typed). They are priced again as today. */
    'sales_order.order.update': { input: OrderPatchIn; output: OrderOut };
    /** What a customer usually orders, the most ordered first at today's price, and their last order, to repeat it. last_order is their latest one not cancelled, with each product and its boxes: sending those lines to sales_order.order.create orders the same again at today's prices. A product no longer sold is left out of rows and has to be left out of the new order. */
    'sales_order.order.usual': { input: UsualIn; output: UsualOut };
  }
}
