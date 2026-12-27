// Types of apps/sale/schemas/orders.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { OrderSource, OrderStatus, PageIn } from './fields';
import type { ComboLineIn, OpenLineIn, ProductLineIn, ServiceLineIn } from './lines';
import type { PaperOut } from './sales';

export interface OrderOpenIn {
  label?: string;
  notes?: string;
  appointment_id?: string | null;
  source?: 'pos' | 'online';
  lines?: ProductLineIn[];
  open_lines?: OpenLineIn[];
  service_lines?: ServiceLineIn[];
  combo_lines?: ComboLineIn[];
}

export interface OrderRefIn {
  order_id: string;
}

/** `attempt_key` of a line a sheet adds: the same on a retry, which answers with the check the first try made (also in
 *  the open price, the service and the menu). */
export interface OrderAddLineIn extends ProductLineIn {
  order_id: string;
  attempt_key?: string;
}

export interface OrderAddOpenLineIn extends OpenLineIn {
  order_id: string;
  attempt_key?: string;
}

export interface OrderAddServiceLineIn extends ServiceLineIn {
  order_id: string;
  attempt_key?: string;
}

export interface OrderAddComboLineIn extends ComboLineIn {
  order_id: string;
  attempt_key?: string;
}

export interface OrderLineRefIn {
  order_id: string;
  line_id: string;
}

/** SALE-F27: one session of the customer's voucher (Services) pays the line. */
export interface OrderApplyVoucherIn extends OrderLineRefIn {
  grant_id: string;
}

export interface OrderUpdateLineIn extends OrderLineRefIn {
  quantity?: string | number;
  is_gift?: boolean;
  gift_reason?: string;
  /** Empty text clears it; absent keeps it. */
  notes?: string;
}

export interface OrderSetLineStaffIn extends OrderLineRefIn {
  staff_id: string | null;
}

export interface OrderVoidLineIn extends OrderLineRefIn {
  reason: string;
}

export interface OrderSplitIn {
  order_id: string;
  line_ids?: string[];
  label?: string;
}

export interface OrderMergeIn {
  from_order_id: string;
  to_order_id: string;
}

export interface OrderSetDiscountIn {
  order_id: string;
  discount_percent: string | number;
  /** Cents; absent keeps the one the check has. */
  discount_amount?: number;
}

export interface OrderSetLineDiscountIn extends OrderLineRefIn {
  discount_percent: string | number;
}

export interface OrderSetLabelIn {
  order_id: string;
  label: string;
}

export interface OrderSetAppointmentIn {
  order_id: string;
  appointment_id: string | null;
}

export interface OrderFireIn {
  order_id: string;
  label?: string;
  channel?: 'dine_in' | 'takeaway' | 'delivery';
  priority?: string;
  /** Who attends the check as the till names it («Atiende»); empty: who sends it. */
  waiter?: string;
}

export interface OrderListIn extends PageIn {
  /** open by default. */
  status?: OrderStatus | null;
  search?: string;
}

export interface OrderLineOut {
  id: string;
  position: number;
  product_id: string | null;
  department_id: string | null;
  name: string;
  sku: string;
  is_service: boolean;
  unit: string;
  quantity: string;
  /** Frozen price in cents, per `price_quantity` of `pricing_unit`. */
  unit_price: number;
  price_quantity: string;
  pricing_unit: string;
  tax_category_key: string;
  discount_percent: string;
  discount_approved: boolean;
  is_gift: boolean;
  gift_reason: string;
  notes: string;
  staff_id: string | null;
  /** Services' service, if it is one. */
  service_id: string | null;
  /** A session of a customer's voucher pays it: charged at 0. */
  paid_by_voucher: boolean;
  voucher_session_id: string | null;
  voucher_grant_id: string | null;
  /** The voucher's name, as it was applied. */
  voucher_name: string;
  /** Sessions the voucher had left after this one when applied; null = unlimited. */
  voucher_remaining: number | null;
  /** Until when the session stays held for the line. */
  voucher_hold_until: string | null;
  /** Provisional, before the ticket discount. */
  line_total: number;
  /** A comp: what it would charge were it not one, the amount the till strikes through; 0 otherwise. */
  gift_amount: number;
  /** Kitchen round; 0 = pending. */
  round_no: number;
  fired_at: string | null;
  /** SALE-F11: the options chosen, frozen when it was ordered, in the order chosen. */
  modifiers: ModifierPickOut[];
  /** The options of another tax category, each charged on a child line of its own. */
  modifier_lines: ModifierLineOut[];
  /** What the kitchen reads under the dish. */
  kitchen_text: string;
  /** SALE-F12: a menu of Menus, its dishes and how it is charged, frozen when it was ordered. */
  combo: ComboLineOut | null;
}

export interface ComboDishOut {
  option_id: string;
  group_name: string;
  product_id: string;
  product_name: string;
  category_id: string | null;
  is_service: boolean;
  /** Picks of it in one menu. */
  quantity: number;
  price_delta: number;
  tax_category_key: string | null;
  /** Its part of one menu's amount, in cents, when the menu is split. */
  amount: number | null;
}

export interface ComboLineOut {
  combo_id: string;
  kitchen_name: string;
  supply_kind: 'service' | 'goods';
  /** Charged as one line per dish, each at its own VAT. */
  split: boolean;
  components: ComboDishOut[];
}

export interface ModifierPickOut {
  option_id: string;
  group_id: string;
  group_name: string;
  name: string;
  kitchen_name: string;
  price_delta: number;
  tax_category_key: string | null;
  own_line: boolean;
}

export interface ModifierLineOut {
  option_id: string;
  name: string;
  tax_category_key: string;
  unit_price: number;
  /** How many per unit of the dish. */
  quantity: number;
}

export interface OrderOut {
  id: string;
  status: OrderStatus;
  /** How it was opened: the till, a counter sale or a customer's online order. */
  source: OrderSource;
  label: string;
  notes: string;
  appointment_id: string | null;
  discount_percent: string;
  discount_amount: number;
  discount_approved: boolean;
  provisional_total: number;
  /** Send it with the charge: a newer one refuses the charge. */
  version: number;
  lines_count: number;
  created_at: string;
  updated_at: string;
  /** The lines left to charge. */
  lines: OrderLineOut[];
  /** A check joined with another (`sale.order.merge`) ends voided and names the one that stays; null otherwise. */
  merged_into_id: string | null;
  /** Opening the check of an appointment that already had one answers that one (nothing added). */
  already: boolean;
}

export interface OrderRow {
  id: string;
  status: OrderStatus;
  label: string;
  provisional_total: number;
  lines_count: number;
  appointment_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface SplitLineOut {
  order: OrderOut;
  new_line_ids: string[];
}

export interface OrderSplitOut {
  order: OrderOut;
  new_order: OrderOut;
}

export interface OrderFireOut {
  order: OrderOut;
  round_no: number;
  lines_count: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'sale.order.list': { input: OrderListIn; output: Page<OrderRow> };
    'sale.order.get': { input: OrderRefIn; output: OrderOut };
    'sale.order.open': { input: OrderOpenIn; output: OrderOut };
    'sale.order.add_line': { input: OrderAddLineIn; output: OrderOut };
    'sale.order.add_open_line': { input: OrderAddOpenLineIn; output: OrderOut };
    'sale.order.add_service_line': { input: OrderAddServiceLineIn; output: OrderOut };
    'sale.order.add_combo_line': { input: OrderAddComboLineIn; output: OrderOut };
    'sale.order.apply_voucher': { input: OrderApplyVoucherIn; output: OrderOut };
    'sale.order.remove_voucher': { input: OrderLineRefIn; output: OrderOut };
    'sale.order.update_line': { input: OrderUpdateLineIn; output: OrderOut };
    'sale.order.set_line_staff': { input: OrderSetLineStaffIn; output: OrderOut };
    'sale.order.split_line': { input: OrderLineRefIn; output: SplitLineOut };
    'sale.order.remove_line': { input: OrderLineRefIn; output: OrderOut };
    'sale.order.void_line': { input: OrderVoidLineIn; output: OrderOut };
    'sale.order.fire': { input: OrderFireIn; output: OrderFireOut };
    'sale.order.print_bill': { input: OrderRefIn; output: PaperOut };
    'sale.order.split': { input: OrderSplitIn; output: OrderSplitOut };
    'sale.order.merge': { input: OrderMergeIn; output: OrderOut };
    'sale.order.void': { input: OrderRefIn; output: OrderOut };
    'sale.order.void_ordered': { input: OrderRefIn; output: OrderOut };
    'sale.order.set_discount': { input: OrderSetDiscountIn; output: OrderOut };
    'sale.order.set_discount_over_limit': { input: OrderSetDiscountIn; output: OrderOut };
    'sale.order.set_line_discount': { input: OrderSetLineDiscountIn; output: OrderOut };
    'sale.order.set_line_discount_over_limit': { input: OrderSetLineDiscountIn; output: OrderOut };
    'sale.order.set_label': { input: OrderSetLabelIn; output: OrderOut };
    'sale.order.set_appointment': { input: OrderSetAppointmentIn; output: OrderOut };
  }
}
