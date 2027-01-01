// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

/** One of the business's people a letter from ERPlora's address may go to, who forwards it. */
export interface BaseMailRecipientOut {
  /** How the business names them. */
  name: string;
  /** Their email, the one the letter goes to. */
  email: string;
}

/** What an app's read of the names its assistant's card shows answers for a record (``exactly_one``). */
export interface BaseRecordNameOut {
  /** What the screens of its app call it, in the reader's language. */
  name: string;
}

export interface AllocationIn {
  /** The tender of the sale the money comes off. */
  payment_id: string;
  /** What goes back on it, in cents. */
  amount: number;
  /** Another payment method to give it back by; empty = the tender's own. */
  to_method_id?: string | null;
}

export interface AlsoReturnedOut {
  /** The app that keeps it with the sale (tip: Tips). */
  app: string;
  /** What it is, in the person's language (a tip). */
  label: string;
  /** What goes back, in minor units. */
  amount: number;
}

export interface BillNoteOut {
  /** The open check. */
  order_id: string;
  /** When its bill was first printed: its table shows «Bill requested» until the check is closed. */
  bill_printed_at: string;
}

/** One entry per fiscal key (tax, regime, qualification, exemption cause, rates) and component: the shape Invoicing declares. A sale charged before the key was kept reads as subject VAT. */
export interface BreakdownOut {
  /** The rate. */
  rate_pct: string;
  /** vat, or the component's name (surcharge…). */
  label: string;
  /** The component's tax: vat, surcharge, igic, ipsi… */
  tax_type: string;
  /** The VAT regime key of the rule (01 = general). */
  regime: string;
  /** subject, subject_reverse, exempt, not_subject or not_subject_location. */
  qualification: string;
  /** The exemption cause (E1–E8) of an exempt key. */
  exempt_reason: string;
  /** Taxable base of the key, in cents. */
  base: number;
  /** Tax of this component of the key, in cents. */
  tax: number;
}

export interface BusinessDayOut {
  /** Today in the business's time zone. */
  today: string;
}

export interface ByStaffOut {
  /** One row per professional, the one who produced most first. */
  rows: StaffTotal[];
}

export interface CheckTableOut {
  /** The table with its zone, as Tables names it: «5 (Terrace)». */
  label: string;
  /** How the table is now, without this check. */
  status_now: 'available' | 'occupied' | 'reserved' | 'blocked' | 'inactive';
  /** How many other checks are still open at it. */
  open_checks: number;
}

export interface CheckoutStepOut {
  /** «<app>.<step>». */
  key: string;
  /** The app that adds the step. */
  app: string;
  /** The component of that app that paints the step, without .vue. */
  component: string;
}

export interface CheckoutStepsOut {
  /** What the apps on add to the charge, between the amount and the tenders, in their order; empty when none does, and then a charge takes nothing added to its tenders. */
  steps: CheckoutStepOut[];
}

/** A dish picked in a menu of Menus: by the choice's id, or by its product (and course). */
export interface ComboChoiceIn {
  /** The choice's id (combo.combo.for_sale). */
  option_id?: string | null;
  /** The SKU or name of the product picked, when the choice's id is not known. */
  product?: string | null;
  /** The course it is picked in, when the product is in several. */
  group?: string | null;
  /** How many times it is picked in one menu (two coffees: 2). */
  quantity?: number;
  /** The options of Modifiers chosen for the dish (modifier.group.for_target of its product), in the order they were chosen: the same the dish asks sold on its own. Each pick of the dish carries them all. */
  option_ids?: string[];
}

export interface ComboDishOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The allergens of the customer's allergy the dish contains, in the order of the list; none if it contains none of them or there is no allergy. */
  allergy_in_dish: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The choice of Menus picked. */
  option_id: string;
  /** Its course, when it was ordered. */
  group_name: string;
  /** Its product (Inventory). */
  product_id: string;
  /** Its name. */
  product_name: string;
  /** Its product's first category. */
  category_id: string | null;
  /** A service product never moves stock. */
  is_service: boolean;
  /** Picks of it in one menu. */
  quantity: number;
  /** Its supplement in cents, frozen when it was ordered. */
  price_delta: number;
  /** Its tax category when the menu is split. */
  tax_category_key: string | null;
  /** Its part of one menu's amount, in cents, when the menu is split. */
  amount: number | null;
  /** The options of Modifiers chosen for it, by name, in the order chosen. */
  modifiers: string[];
}

export interface ComboLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The menu's id (combo.combo.for_sale). */
  combo_id?: string | null;
  /** The menu's name, when its id is not known. */
  combo?: string | null;
  /** The dishes picked, course by course; Menus checks the courses and prices the menu. */
  choices?: ComboChoiceIn[];
}

export interface ComboLineOut {
  /** The menu of Menus. */
  combo_id: string;
  /** What the kitchen reads as the menu's name. */
  kitchen_name: string;
  /** service (eaten in) or goods (to take away). */
  supply_kind: 'service' | 'goods';
  /** True: charged as one line per dish, each at its own tax category and part of the amount. */
  split: boolean;
  /** Its dishes, course by course. */
  components: ComboDishOut[];
}

export interface CompleteIn {
  /** The open check to charge. */
  order_id?: string | null;
  /** Only these lines of the check (a partial charge); none = all. */
  line_ids?: string[];
  /** Loose catalog lines (a counter sale). */
  lines?: ProductLineIn[];
  /** Loose open-price lines (a counter sale). */
  open_lines?: OpenLineIn[];
  /** Loose lines of services of the Services app (a counter sale). */
  service_lines?: ServiceLineIn[];
  /** Loose menus of the Menus app, each with its dishes (a counter sale). */
  combo_lines?: ComboLineIn[];
  /** Counter sale only: ticket discount in %. */
  discount_percent?: number | string;
  /** Counter sale only: fixed ticket discount in cents. */
  discount_amount?: number;
  /** The attempt's key: born when the charge sheet opens and reused on every retry, so a retry never charges twice. */
  idempotency_key: string;
  /** The check's version the screen charged; a newer one refuses the charge. */
  order_version?: number | null;
  /** The tenders; none = all in cash, exact amount. */
  payments?: PaymentIn[];
  /** ticket or invoice; the settings' default when empty. */
  document_type?: 'ticket' | 'invoice' | null;
  /** The customer's card; charging a check without one, the sale is for the customer the check has. */
  customer_id?: string | null;
  /** The customer's name, phone or email, when the id is not known. */
  customer?: string | null;
  /** Invoice: name or company name (the card's by default). */
  customer_name?: string;
  /** Invoice: tax id (the card's by default). */
  customer_tax_id?: string;
  /** Invoice: address (the card's by default). */
  customer_address?: string;
  /** Invoice: ISO country code of the customer (the card's by default); empty = the business's. */
  customer_country?: string | null;
  /** Invoice abroad: 02 EU VAT, 03 passport, 04 foreign tax id, 05 residence certificate, 06 other, 07 not registered. */
  customer_id_type?: '' | '02' | '03' | '04' | '05' | '06' | '07';
  /** Who served the sale (a member of Staff); empty = who serves the check. */
  staff_id?: string | null;
  /** Counter sale: the appointment it charges. */
  appointment_id?: string | null;
  /** Notes of the sale. */
  notes?: string;
}

export interface DayTotal {
  /** Business day. */
  day: string;
  /** Sold that day, in cents. */
  total: number;
}

export interface DepartmentIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The name the cashier reads, e.g. Fruit and veg. */
  name: string;
  /** The tax category it charges at: its key, its name or an alias. */
  tax_category_key: string;
  /** Position in the open-price sheet. */
  sort_order?: number;
}

export interface DepartmentListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the name. */
  search?: string | null;
  /** Column to sort by. */
  sort?: 'sort_order' | 'name';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface DepartmentOut {
  /** The department's id. */
  id: string;
  /** Its name. */
  name: string;
  /** Key of the tax category it charges at. */
  tax_category_key: string;
  /** That category's name in the reader's language. */
  tax_category_name: string;
  /** The rate it charges today in the business's country; empty without a rule. */
  tax_rate_pct: string | null;
  /** Position in the open-price sheet. */
  sort_order: number;
}

export interface DepartmentRefIn {
  /** The department's id. */
  id?: string | null;
  /** Its name, when its id is not known. */
  department?: string | null;
}

export interface DepartmentUpdateIn {
  /** The department's id. */
  id?: string | null;
  /** Its name, when its id is not known. */
  department?: string | null;
  /** New name. */
  name?: string | null;
  /** New tax category: its key, its name or an alias. */
  tax_category_key?: string | null;
  /** New position. */
  sort_order?: number | null;
}

export interface LastDaysOut {
  /** Seven days, oldest first, 0 on a day without sales. */
  rows: DayTotal[];
}

export interface LetterheadIn {
  /** The sale whose paper it heads: its fiscal document's issuer. None: today's, for a bill. */
  sale_id?: string | null;
}

export interface LetterheadOut {
  /** The sale it was asked for, if any. */
  sale_id: string | null;
  /** The business's name on paper: the issuer's legal name. */
  name: string;
  /** The business's tax ID as the paper prints it (ESB12345674 while registered for intra-EU operations, ROI); empty without an issuer. */
  tax_id: string;
  /** What goes under the name: the address, then the receipt header's lines. */
  lines: string[];
}

export interface LineOption {
  /** The line. */
  line_id: string;
  /** Its name. */
  name: string;
  /** Its unit. */
  unit: string;
  /** Units sold. */
  quantity: string;
  /** Units already back. */
  returned: string;
  /** Units that can still come back. */
  left: string;
  /** What the line charged, in cents. */
  line_total: number;
  /** A comp. */
  is_gift: boolean;
  /** A voucher session paid it: returning it gives the session back. */
  paid_by_voucher: boolean;
  /** The voucher that paid it. */
  voucher_name: string;
}

export interface MethodTotal {
  /** The payment method, in the reader's language. */
  name: string;
  /** cash, card, transfer or other. */
  type: 'cash' | 'card' | 'transfer' | 'other';
  /** Charged with it, in cents. */
  gross_total: number;
  /** Given back with it, in cents: a refund may leave by another method than the charge's. */
  refunded_total: number;
  /** What it charged minus what it gave back, in cents; below zero when it gave back more. */
  total_revenue: number;
}

export interface ModifierLineOut {
  /** The option charged on a line of its own. */
  option_id: string;
  /** Its name. */
  name: string;
  /** Its tax category: the child line's. */
  tax_category_key: string;
  /** Its price in cents, frozen when it was ordered. */
  unit_price: number;
  /** How many per unit of the dish. */
  quantity: number;
}

export interface ModifierPickOut {
  /** The option of Modifiers chosen. */
  option_id: string;
  /** Its group. */
  group_id: string;
  /** Its group's name, when it was ordered. */
  group_name: string;
  /** Its name, as the receipt prints it. */
  name: string;
  /** What the kitchen reads. */
  kitchen_name: string;
  /** Its supplement in cents, frozen when it was ordered. */
  price_delta: number;
  /** Its own tax category; null = the dish's. */
  tax_category_key: string | null;
  /** True: charged on a child line of its own (another tax category). */
  own_line: boolean;
}

export interface OpenLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The amount typed, in cents, per unit. */
  unit_price: number;
  /** The department it is charged at. */
  department_id?: string | null;
  /** The department's name, when its id is not known. */
  department?: string | null;
  /** Without departments: the tax category (key, name or alias) it is charged at. */
  tax_category_key?: string | null;
  /** The line's name; the department's by default. */
  name?: string;
}

export interface OrderAddComboLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The menu's id (combo.combo.for_sale). */
  combo_id?: string | null;
  /** The menu's name, when its id is not known. */
  combo?: string | null;
  /** The dishes picked, course by course; Menus checks the courses and prices the menu. */
  choices?: ComboChoiceIn[];
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The open check's id. */
  order_id: string;
}

export interface OrderAddLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** The options of Modifiers chosen for the product (modifier.group.for_target), in the order they were chosen; one chosen twice is named twice. */
  option_ids?: string[];
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The open check's id. */
  order_id: string;
}

export interface OrderAddOpenLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The amount typed, in cents, per unit. */
  unit_price: number;
  /** The department it is charged at. */
  department_id?: string | null;
  /** The department's name, when its id is not known. */
  department?: string | null;
  /** Without departments: the tax category (key, name or alias) it is charged at. */
  tax_category_key?: string | null;
  /** The line's name; the department's by default. */
  name?: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The open check's id. */
  order_id: string;
}

export interface OrderAddServiceLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The service's id (Services). */
  service_id?: string | null;
  /** The service's name, when its id is not known. */
  service?: string | null;
  /** Only for a service without a fixed price (from, hourly, variable, free): the amount charged per unit, in cents, within its minimum and maximum. */
  unit_price?: number | null;
  /** The price the check's appointment booked for this service, in cents, whatever the catalog says today; without an appointment it is an open price. */
  booked_price?: number | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The open check's id. */
  order_id: string;
}

export interface OrderApplyVoucherIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
  /** The voucher sold (Services) whose session pays the line: one of the customer's, read with service.grant.tender_options. */
  grant_id: string;
}

export interface OrderFireIn {
  /** The open check whose pending lines go to the kitchen. */
  order_id: string;
  /** What the kitchen reads as the check's name, e.g. Table 4. */
  label?: string;
  /** dine_in, takeaway or delivery. */
  channel?: 'dine_in' | 'takeaway' | 'delivery';
  /** Priority the kitchen shows, e.g. urgent. */
  priority?: string;
  /** Who attends the check as the till names it («Atiende»); empty: who sends it. */
  waiter?: string;
}

export interface OrderFireOut {
  /** The check after sending. */
  order: OrderOut;
  /** The kitchen round just sent. */
  round_no: number;
  /** Lines sent. */
  lines_count: number;
}

export interface OrderLineOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The allergens of the customer's allergy the dish contains, in the order of the list; none if it contains none of them or there is no allergy. */
  allergy_in_dish: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The customer's allergy: the allergens, by their codes and in the order of the list, the person it is for must not eat; none if no allergy was marked. */
  allergy: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The line's id. */
  id: string;
  /** Its place in the check. */
  position: number;
  /** Inventory's product, if it is one. */
  product_id: string | null;
  /** The department of an open price, if it is one. */
  department_id: string | null;
  /** Name. */
  name: string;
  /** SKU. */
  sku: string;
  /** A service never moves stock. */
  is_service: boolean;
  /** Unit of the quantity. */
  unit: string;
  /** Quantity. */
  quantity: string;
  /** Frozen price in cents, per price_quantity of pricing_unit. */
  unit_price: number;
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: string;
  /** Its tax category. */
  tax_category_key: string;
  /** Line discount in %. */
  discount_percent: string;
  /** A manager approved a discount over the cap. */
  discount_approved: boolean;
  /** A comp. */
  is_gift: boolean;
  /** Why it is a comp. */
  gift_reason: string;
  /** Note. */
  notes: string;
  /** Who serves it; empty = the check's. */
  staff_id: string | null;
  /** Services' service, if it is one. */
  service_id: string | null;
  /** A session of a customer's voucher pays it: it is charged at 0. */
  paid_by_voucher: boolean;
  /** The voucher session (Services) that pays it. */
  voucher_session_id: string | null;
  /** The voucher sold that pays it. */
  voucher_grant_id: string | null;
  /** The voucher's name, as it was applied. */
  voucher_name: string;
  /** Sessions the voucher had left after this one when applied; null = unlimited. */
  voucher_remaining: number | null;
  /** Until when the session stays held for the line (one day). */
  voucher_hold_until: string | null;
  /** Provisional amount in cents, before the ticket discount. */
  line_total: number;
  /** A comp: what it would charge were it not one, in cents, the amount the till strikes through; 0 for a line that is not a comp. */
  gift_amount: number;
  /** Kitchen round it was sent in; 0 = pending. */
  round_no: number;
  /** When it was sent to the kitchen. */
  fired_at: string | null;
  /** The options of Modifiers chosen, frozen when it was ordered, in the order chosen. */
  modifiers: ModifierPickOut[];
  /** The options of another tax category: each one charged on a child line of its own. */
  modifier_lines: ModifierLineOut[];
  /** What the kitchen reads under the dish (+CHEESE, -ONION). */
  kitchen_text: string;
  /** A menu of Menus: its dishes and how it is charged, frozen when it was ordered. */
  combo: ComboLineOut | null;
}

export interface OrderLineRefIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
}

export interface OrderListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Only checks of this status; open by default. */
  status?: 'open' | 'completed' | 'voided' | null;
  /** Part of the title. */
  search?: string | null;
}

export interface OrderMergeIn {
  /** The check that is absorbed (it ends voided). */
  from_order_id: string;
  /** The check that stays with every line. */
  to_order_id: string;
}

export interface OrderOpenIn {
  /** The check's title, e.g. Ana — terrace. */
  label?: string;
  /** Notes of the check. */
  notes?: string;
  /** The appointment (Appointments) this check charges. */
  appointment_id?: string | null;
  /** Who serves the check (a member of Staff): the kitchen ticket names them and its sales are theirs; empty = whoever holds the session. */
  staff_id?: string | null;
  /** Where it comes from: pos, the till; online, a customer's order from their phone. */
  source?: 'pos' | 'online';
  /** Catalog lines to start with. */
  lines?: ProductLineIn[];
  /** Open-price lines to start with (needs the open-price permission). */
  open_lines?: OpenLineIn[];
  /** Lines of services of the Services app to start with. */
  service_lines?: ServiceLineIn[];
  /** Menus of the Menus app to start with, each with its dishes. */
  combo_lines?: ComboLineIn[];
}

export interface OrderOut {
  /** The check's id. */
  id: string;
  /** open, completed or voided. */
  status: 'open' | 'completed' | 'voided';
  /** How it was opened: pos (the till), counter or online (a customer's order). */
  source: 'pos' | 'counter' | 'online';
  /** Title. */
  label: string;
  /** Notes. */
  notes: string;
  /** The appointment it charges. */
  appointment_id: string | null;
  /** Who serves the check (a member of Staff): the kitchen ticket names them and its sales are theirs; empty = whoever holds the session. */
  staff_id: string | null;
  /** Their name, as Staff said it when they were chosen; empty for «me». */
  staff_name: string;
  /** Ticket discount in %. */
  discount_percent: string;
  /** Fixed ticket discount in cents. */
  discount_amount: number;
  /** A manager approved a ticket discount over the cap. */
  discount_approved: boolean;
  /** What is left to charge in cents, with its ticket discount, as the till's Total (provisional). */
  provisional_total: number;
  /** Goes up with every change: a charge sent with an older one is refused. */
  version: number;
  /** How many lines are left to charge. */
  lines_count: number;
  /** When it was opened. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** The lines left to charge, in order. */
  lines: OrderLineOut[];
  /** A check joined with another (sale.order.merge) ends voided and names here the check that stays; null otherwise. */
  merged_into_id: string | null;
  /** Opening a check of an appointment that already has one open answers that one: true, nothing was added to it. */
  already: boolean;
}

export interface OrderRefIn {
  /** The open check's id. */
  order_id: string;
}

export interface OrderRow {
  /** The check's id. */
  id: string;
  /** open, completed or voided. */
  status: 'open' | 'completed' | 'voided';
  /** Title. */
  label: string;
  /** What is left to charge in cents, with its ticket discount (provisional). */
  provisional_total: number;
  /** Lines left to charge. */
  lines_count: number;
  /** The appointment it charges. */
  appointment_id: string | null;
  /** When it was opened. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
}

export interface OrderSetAppointmentIn {
  /** The open check's id. */
  order_id: string;
  /** The appointment it charges; empty unlinks it. */
  appointment_id: string | null;
}

export interface OrderSetDiscountIn {
  /** The open check's id. */
  order_id: string;
  /** Ticket discount in %, 0 to 100; 0 removes it. */
  discount_percent: number | string;
  /** Fixed ticket discount in cents; empty keeps the one it has. */
  discount_amount?: number | null;
}

export interface OrderSetLabelIn {
  /** The open check's id. */
  order_id: string;
  /** Its title, e.g. Table 4 or Ana — terrace. */
  label: string;
}

export interface OrderSetLineAllergyIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
  /** All the allergens the person it is for must not eat, by their codes, of the fourteen that must be declared: they replace the ones marked; an empty list takes the allergy off. */
  allergy: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
}

export interface OrderSetLineDiscountIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
  /** Line discount in %, 0 to 100; 0 removes it. */
  discount_percent: number | string;
}

export interface OrderSetLineStaffIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
  /** Who did it (a member of Staff); empty = the check's professional. */
  staff_id: string | null;
}

export interface OrderSetStaffIn {
  /** The open check's id. */
  order_id: string;
  /** Who serves the check (a member of Staff): the kitchen ticket names them and its sales are theirs; empty = whoever holds the session. */
  staff_id: string | null;
}

export interface OrderSplitIn {
  /** The check to split. */
  order_id: string;
  /** Lines that move to the new check; none = a blank one. */
  line_ids?: string[];
  /** The new check's title. */
  label?: string;
}

export interface OrderSplitOut {
  /** The check split. */
  order: OrderOut;
  /** The new check with the lines that moved. */
  new_order: OrderOut;
}

export interface OrderUpdateLineIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
  /** New quantity; empty keeps it. */
  quantity?: number | string | null;
  /** True: a comp; false: charged again; empty keeps it. */
  is_gift?: boolean | null;
  /** Why it is a comp. */
  gift_reason?: string | null;
  /** New note; empty text clears it; absent keeps it; an allergy goes to sale.order.set_line_allergy. */
  notes?: string | null;
}

export interface OrderVoidLineIn {
  /** The open check's id. */
  order_id: string;
  /** The line's id. */
  line_id: string;
  /** Why a line already sent to the kitchen is voided. */
  reason: string;
}

export interface OrderVoidedOut {
  /** The check's id. */
  id: string;
  /** open, completed or voided. */
  status: 'open' | 'completed' | 'voided';
  /** How it was opened: pos (the till), counter or online (a customer's order). */
  source: 'pos' | 'counter' | 'online';
  /** Title. */
  label: string;
  /** Notes. */
  notes: string;
  /** The appointment it charges. */
  appointment_id: string | null;
  /** Who serves the check (a member of Staff): the kitchen ticket names them and its sales are theirs; empty = whoever holds the session. */
  staff_id: string | null;
  /** Their name, as Staff said it when they were chosen; empty for «me». */
  staff_name: string;
  /** Ticket discount in %. */
  discount_percent: string;
  /** Fixed ticket discount in cents. */
  discount_amount: number;
  /** A manager approved a ticket discount over the cap. */
  discount_approved: boolean;
  /** What is left to charge in cents, with its ticket discount, as the till's Total (provisional). */
  provisional_total: number;
  /** Goes up with every change: a charge sent with an older one is refused. */
  version: number;
  /** How many lines are left to charge. */
  lines_count: number;
  /** When it was opened. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** The lines left to charge, in order. */
  lines: OrderLineOut[];
  /** A check joined with another (sale.order.merge) ends voided and names here the check that stays; null otherwise. */
  merged_into_id: string | null;
  /** Opening a check of an appointment that already has one open answers that one: true, nothing was added to it. */
  already: boolean;
  /** The table the check was at and how it is now; null: it was at none the reader may see. */
  table: CheckTableOut | null;
}

export interface Page_DepartmentOut_ {
  /** The rows of this page. */
  rows: DepartmentOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_OrderRow_ {
  /** The rows of this page. */
  rows: OrderRow[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_PaymentMethodOut_ {
  /** The rows of this page. */
  rows: PaymentMethodOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_QuickNoteOut_ {
  /** The rows of this page. */
  rows: QuickNoteOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_SaleLineRow_ {
  /** The rows of this page. */
  rows: SaleLineRow[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_SaleMethodRow_ {
  /** The rows of this page. */
  rows: SaleMethodRow[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_SaleRow_ {
  /** The rows of this page. */
  rows: SaleRow[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface PaperOut {
  /** True: Printing queued it for its printer. False, only for the charge's own paper: Printing is not on, no printer takes it, its fiscal document is still pending or Printing refused it — the device prints the screen's paper, unless Printing's settings leave the bill and the receipt to the device with its own receipt printer and this device is not it: then nothing prints here. A reprint or a bill that is not queued fails and says why. */
  queued: boolean;
  /** Its job in the printing queue. */
  job_id: string | null;
  /** The printer it went to. */
  printer: string | null;
  /** True: queued, but nothing has come out yet, as no device that prints that printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

export interface PaymentIn {
  /** The payment method's id. */
  method_id?: string | null;
  /** Its name or its type (cash, card…), when its id is not known. */
  method?: string | null;
  /** What this leg pays, in cents; empty = what is left to pay. */
  amount?: number | null;
  /** Cash: what was handed over (the change comes out of it). */
  tendered?: number | null;
  /** A free reference of the leg, e.g. the card's authorisation. */
  reference?: string;
  /** Leave it out: only another app's own step at the charge sheet fills it, never what someone asks. */
  extra?: number;
  /** Leave it out: the name of that app's added amount, filled by its step. */
  extra_label?: string;
}

export interface PaymentMethodIn {
  /** The method's name, e.g. Bizum. */
  name: string;
  /** cash (default), card, transfer or other. */
  type?: 'cash' | 'card' | 'transfer' | 'other';
  /** Position in the charge sheet. */
  sort_order?: number;
}

export interface PaymentMethodListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the name. */
  search?: string | null;
}

export interface PaymentMethodOut {
  /** The method's id. */
  id: string;
  /** Its name as stored. */
  name: string;
  /** Its name in the reader's language (the factory ones are translated). */
  display_name: string;
  /** cash, card, transfer or other. */
  type: 'cash' | 'card' | 'transfer' | 'other';
  /** Position in the charge sheet. */
  sort_order: number;
  /** Cash: asks what was handed over and gives change. */
  requires_change: boolean;
  /** Whether the till settings let it charge today. */
  allowed: boolean;
}

export interface PeriodIn {
  /** From this business day (inclusive); empty = since always. */
  date_from?: string | null;
  /** Up to this business day (inclusive); empty = up to today. */
  date_to?: string | null;
}

export interface PreviewIn {
  /** The open check to charge. */
  order_id?: string | null;
  /** Only these lines of the check (a partial charge); none = all. */
  line_ids?: string[];
  /** Loose catalog lines (a counter sale). */
  lines?: { quantity?: number | string; notes?: string; staff_id?: string | null; is_gift?: boolean; gift_reason?: string; product_id?: string | null; product?: string | null; option_ids?: string[] }[];
  /** Loose open-price lines (a counter sale). */
  open_lines?: { quantity?: number | string; notes?: string; staff_id?: string | null; is_gift?: boolean; gift_reason?: string; unit_price: number; department_id?: string | null; department?: string | null; tax_category_key?: string | null; name?: string }[];
  /** Loose lines of services of the Services app (a counter sale). */
  service_lines?: { quantity?: number | string; notes?: string; staff_id?: string | null; is_gift?: boolean; gift_reason?: string; service_id?: string | null; service?: string | null; unit_price?: number | null; booked_price?: number | null }[];
  /** Loose menus of the Menus app, each with its dishes (a counter sale). */
  combo_lines?: { quantity?: number | string; notes?: string; staff_id?: string | null; is_gift?: boolean; gift_reason?: string; combo_id?: string | null; combo?: string | null; choices?: ComboChoiceIn[] }[];
  /** Counter sale only: ticket discount in %. */
  discount_percent?: number | string;
  /** Counter sale only: fixed ticket discount in cents. */
  discount_amount?: number;
}

export interface PreviewLineOut {
  /** The check's line. */
  order_line_id: string | null;
  /** Name. */
  name: string;
  /** Quantity. */
  quantity: string;
  /** Unit. */
  unit: string;
  /** Frozen price in cents, per price_quantity of pricing_unit. */
  unit_price: number;
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: string;
  /** Line discount in %. */
  discount_percent: string;
  /** A comp. */
  is_gift: boolean;
  /** Services' service, if it is one. */
  service_id: string | null;
  /** A voucher session pays it (at 0). */
  paid_by_voucher: boolean;
  /** The voucher that pays it. */
  voucher_name: string;
  /** Sessions the voucher had left after this one when applied; null = unlimited. */
  voucher_remaining: number | null;
  /** Tax category. */
  tax_category_key: string;
  /** Rate applied. */
  tax_rate: string;
  /** Base in cents. */
  net_amount: number;
  /** Tax in cents. */
  tax_amount: number;
  /** Total in cents. */
  line_total: number;
  /** What it comes to with its own discount and before the check's, in cents and in the prices' mode (with or without VAT): what its row of the bill says. */
  listed_amount: number;
  /** The options charged inside the line. */
  modifiers: string[];
  /** The line's note, as its bill and its ticket print it. */
  notes: string;
  /** An option of another tax category, charged on a line of its own under its dish. */
  is_child: boolean;
  /** The menu this line charges, or a dish of (a menu split per dish); empty otherwise. */
  combo_name: string;
  /** The dishes of a menu charged in one line. */
  components: string[];
}

export interface PreviewOut {
  /** The check valued. */
  order_id: string | null;
  /** Its version: send it with the charge. */
  order_version: number | null;
  /** Lines valued. */
  lines_count: number;
  /** Prices include VAT. */
  tax_included: boolean;
  /** Taxable base in cents. */
  subtotal: number;
  /** Tax in cents. */
  tax_total: number;
  /** Every discount given, in cents. */
  discount_amount: number;
  /** Ticket discount in %. */
  discount_percent: string;
  /** What the ticket discount (its percent and its fixed amount) takes off this charge, in cents. */
  ticket_discount_amount: number;
  /** Comps at cost, in cents (empty without the costs). */
  gift_total: number | null;
  /** What would be charged, in cents. */
  total: number;
  /** Base and tax by fiscal key. */
  breakdown: BreakdownOut[];
  /** Each line valued. */
  lines: PreviewLineOut[];
  /** The whole operation the cash limit looks at, in cents: on a check charged in parts, what it already charged plus all it has left (this charge included); otherwise the total. */
  operation_total: number;
  /** From this operation total on, no cash at all, in cents of limits_currency (Spain: 100000, 1,000.00 EUR); empty = no limit. */
  cash_limit: number | null;
  /** Above this total, only an invoice, in cents of limits_currency (Spain: 300000, 3,000.00 EUR); empty = no limit. */
  ticket_limit: number | null;
  /** The currency (ISO 4217) the law writes both limits in, whatever the business charges in: EUR. */
  limits_currency: string;
}

/** A line of Inventory's catalog: its price, unit and tax category come from the catalog. */
export interface ProductLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The product's id. */
  product_id?: string | null;
  /** The product's SKU or name, when its id is not known. */
  product?: string | null;
  /** The options of Modifiers chosen for the product (modifier.group.for_target), in the order they were chosen; one chosen twice is named twice. */
  option_ids?: string[];
}

export interface QuickNoteIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The note, e.g. no salt. */
  text: string;
  /** Position among the chips. */
  sort_order?: number;
}

export interface QuickNoteListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the text. */
  search?: string | null;
  /** Column to sort by. */
  sort?: 'sort_order' | 'text';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface QuickNoteOut {
  /** The quick note's id. */
  id: string;
  /** Its text. */
  text: string;
  /** Position among the chips. */
  sort_order: number;
}

export interface QuickNoteRefIn {
  /** The quick note's id. */
  id?: string | null;
  /** Its text, when its id is not known. */
  quick_note?: string | null;
}

export interface QuickNoteUpdateIn {
  /** The quick note's id. */
  id?: string | null;
  /** Its text, when its id is not known. */
  quick_note?: string | null;
  /** New text. */
  text?: string | null;
  /** New position. */
  sort_order?: number | null;
}

/** The emails of a sale's receipt. */
export interface ReceiptEmailListIn {
  /** The sale's id. */
  sale_id?: string | null;
  /** Its number, e.g. 20261014-0007, when the id is not known. */
  sale?: string | null;
}

export interface ReceiptEmailListOut {
  /** The email on the card of the sale's customer, the one proposed; empty without one. */
  customer_email: string | null;
  /** The newest first. */
  emails: ReceiptEmailOut[];
  /** The business's own addresses the reader may send it from (send_from); none: only ERPlora's. */
  senders: string[];
  /** Whom the reader may send it to from ERPlora's address: themselves first and, if they see the team's contact details, the rest of the business's people. */
  recipients: BaseMailRecipientOut[];
}

export interface ReceiptEmailOut {
  /** Id of the email. */
  id: string;
  /** The address it goes to; empty once the customer's personal data was erased. */
  to: string | null;
  /** queued and sending: on its way; sent: the mail server took it; failed. */
  status: 'queued' | 'sending' | 'sent' | 'failed';
  /** When it was asked for. */
  requested_at: string;
  /** When the mail server took it; none until then. */
  sent_at: string | null;
  /** Why it was not sent, in the reader's language; empty otherwise. */
  reason: string;
}

/** One record of Sales, or of an app it asks, that the assistant's card names by its id: exactly one (``sale.record.get``). */
export interface RecordRefIn {
  /** A section of the open price. */
  department_id?: string | null;
  /** A quick note. */
  quick_note_id?: string | null;
  /** A payment method. */
  method_id?: string | null;
  /** An open check. */
  order_id?: string | null;
  /** A line of an open check. */
  line_id?: string | null;
  /** A line of a sale. */
  sale_line_id?: string | null;
  /** A tender of a sale. */
  payment_id?: string | null;
  /** A refund of a sale. */
  refund_id?: string | null;
  /** A product of Inventory. */
  product_id?: string | null;
  /** A category of Inventory. */
  category_id?: string | null;
  /** A service of Services. */
  service_id?: string | null;
  /** A menu of Menus. */
  combo_id?: string | null;
  /** A choice of a menu of Menus. */
  dish_id?: string | null;
  /** An option of Modifiers. */
  modifier_id?: string | null;
  /** A member of Staff. */
  staff_id?: string | null;
  /** An appointment of Appointments. */
  appointment_id?: string | null;
  /** A voucher sold, of Services. */
  grant_id?: string | null;
}

export interface RefundByKeyIn {
  /** The refund attempt's key. */
  idempotency_key: string;
}

export interface RefundByKeyOut {
  /** Whether a refund was recorded with that key. */
  found: boolean;
  /** That refund. */
  refund: RefundRow | null;
}

export interface RefundIn {
  /** The sale's id. */
  sale_id?: string | null;
  /** Its number, e.g. 20261014-0007, when the id is not known. */
  sale?: string | null;
  /** Why the money goes back (mandatory). */
  reason: string;
  /** A note of the refund. */
  note?: string;
  /** The attempt's key: a retry with it never refunds twice. */
  idempotency_key?: string | null;
  /** How much goes back on each tender; none = no money (only the session of a voucher). */
  allocations?: AllocationIn[];
  /** The lines that come back; none = only money. A line paid with a voucher gives its session back. */
  lines?: RefundLineIn[];
}

export interface RefundLineIn {
  /** A line of the sale that comes back. */
  line_id: string;
  /** How many units come back; empty = all that is left. */
  quantity?: number | string | null;
}

export interface RefundListOut {
  /** The sale's refunds, newest first. */
  rows: RefundRow[];
}

export interface RefundOptionsOut {
  /** The sale. */
  sale_id: string;
  /** Its number. */
  number: string;
  /** Its status. */
  status: 'completed' | 'voided' | 'refunded';
  /** ISO 4217 currency it was charged in: what goes back goes in it. */
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY). */
  currency_decimals: number;
  /** Its total, in minor units. */
  total: number;
  /** Refunded so far, in minor units. */
  refunded_total: number;
  /** Still refundable, in minor units. */
  refundable_total: number;
  /** One row per tender, always. */
  tenders: TenderOption[];
  /** Its lines and what is left of each. */
  lines: LineOption[];
  /** What goes back to the customer besides the sale's money when a refund leaves nothing to refund (its tip, voided by itself then); a refund of only a part leaves it. */
  also_returned: AlsoReturnedOut[];
}

export interface RefundOut {
  /** True: this attempt had already been recorded. */
  already: boolean;
  /** The refund's id. */
  refund_id: string;
  /** The sale. */
  sale_id: string;
  /** Refunded in cents. */
  total: number;
  /** Whether the sale is now refunded in full. */
  fully_refunded: boolean;
  /** Its rectifying invoice, issued by Invoicing in the same refund: issued; none (no money back, nothing to rectify); pending (Invoicing refused now and issues it later); unavailable. */
  invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** The number of its rectifying invoice (RECT-2026-000001). */
  invoice_number: string;
  /** R5 (of a ticket) or R1 (of an invoice); empty while none. */
  invoice_type: string;
}

export interface RefundRow {
  /** The refund's id. */
  id: string;
  /** The sale. */
  sale_id: string;
  /** Refunded in cents. */
  total: number;
  /** Why. */
  reason: string;
  /** Note. */
  note: string;
  /** When. */
  created_at: string;
  /** Who. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Its rectifying invoice: issued, pending (waits: «Issue now»), unavailable or none. */
  invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** The number of its rectifying invoice; empty while it has none. */
  invoice_number: string;
  /** R5 (of a ticket) or R1 (of an invoice); empty while none. */
  invoice_type: string;
}

export interface SaleByKeyIn {
  /** The attempt's key the charge was sent with. */
  idempotency_key: string;
}

export interface SaleByKeyOut {
  /** Whether a sale was charged with that key. */
  found: boolean;
  /** That sale. */
  sale: SaleOut | null;
}

export interface SaleDishOut {
  /** The dish's product (Inventory). */
  product_id: string;
  /** Its name. */
  product_name: string;
  /** How many in one menu. */
  quantity: number;
  /** The options of Modifiers charged inside it, as the receipt names them. */
  modifiers: string[];
}

/** The lines of the sales these filters find. */
export interface SaleLineListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of what was sold (the name on the receipt), of the sale's number or of the customer's name. */
  search?: string | null;
  /** Only sales of this status. */
  status?: 'completed' | 'voided' | 'refunded' | null;
  /** Only sales paid with this method, in full or in part: its name as the list shows it, in any language and case («Efectivo», «card»). */
  payment_method_name?: string | null;
  /** Part of the customer's name. */
  customer_name?: string | null;
  /** Only this customer's sales. */
  customer_id?: string | null;
  /** Only sales served by this member of Staff. */
  staff_id?: string | null;
  /** Part of the number. */
  number?: string | null;
  /** From this business day (inclusive). */
  date_from?: string | null;
  /** Up to this business day (inclusive). */
  date_to?: string | null;
  /** Total at least, in cents. */
  total_min?: number | null;
  /** Total at most, in cents. */
  total_max?: number | null;
  /** The sales list's search: part of the sale's number or of the customer's name; every line of the sales it finds. */
  sale_search?: string | null;
  /** Sort by when the sale was charged or by its number; a sale's lines, as its receipt. */
  sort?: 'created_at' | 'number';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface SaleLineOut {
  /** The line's id. */
  id: string;
  /** Its place. */
  position: number;
  /** The check's line it came from. */
  order_line_id: string | null;
  /** Inventory's product. */
  product_id: string | null;
  /** The open price's department. */
  department_id: string | null;
  /** Name. */
  name: string;
  /** SKU. */
  sku: string;
  /** A service. */
  is_service: boolean;
  /** Unit. */
  unit: string;
  /** Quantity. */
  quantity: string;
  /** Price in cents, per price_quantity of pricing_unit. */
  unit_price: number;
  /** Quantity the price refers to. */
  price_quantity: string;
  /** Unit the price refers to. */
  pricing_unit: string;
  /** Line discount in %. */
  discount_percent: string;
  /** A comp. */
  is_gift: boolean;
  /** Why. */
  gift_reason: string;
  /** Note. */
  notes: string;
  /** Who served it. */
  staff_id: string | null;
  /** Services' service, if it is one. */
  service_id: string | null;
  /** A voucher session paid it (at 0). */
  paid_by_voucher: boolean;
  /** The voucher that paid it. */
  voucher_name: string;
  /** Tax category. */
  tax_category_key: string;
  /** Rate. */
  tax_rate: string;
  /** Country of the rule. */
  tax_country_code: string;
  /** Region of the rule; empty = the whole country. */
  tax_region_code: string;
  /** Tax's rule. */
  tax_rule_id: string | null;
  /** Base in cents. */
  net_amount: number;
  /** Tax in cents. */
  tax_amount: number;
  /** Total in cents. */
  line_total: number;
  /** Units that came back with refunds. */
  returned_quantity: string;
  /** The options charged inside the line, as the receipt prints them under it. */
  modifiers: string[];
  /** The line of the dish an option of another tax category hangs from. */
  parent_line_id: string | null;
  /** The menu of Menus this line charges, or a dish of. */
  combo_id: string | null;
  /** That menu's name: the receipt's header of its dishes. */
  combo_name: string;
  /** The dishes of the menu charged in this line. */
  components: SaleDishOut[];
}

export interface SaleLineRow {
  /** The line's id. */
  id: string;
  /** Its sale. */
  sale_id: string;
  /** Its sale's number. */
  number: string;
  /** Its sale's business day. */
  business_day: string;
  /** When its sale was charged. */
  created_at: string;
  /** Its sale's status: completed, voided or refunded. */
  status: 'completed' | 'voided' | 'refunded';
  /** Inventory's product; empty for a service or an open price. */
  product_id: string | null;
  /** What was sold, as the receipt names it. */
  name: string;
  /** The product's first category in Inventory. */
  category_id: string | null;
  /** Quantity. */
  quantity: string;
  /** Price in cents, as the line was priced. */
  unit_price: number;
  /** Line discount in %. */
  discount_percent: string;
  /** Total in cents. */
  line_total: number;
  /** What it counts as sold, in cents, as the sales figures count it: its total minus its share of what its sale's refunds gave back, also in part; 0 when its sale was voided. */
  revenue: number;
  /** How much of it counts as sold, in its unit, as `revenue` counts its money: its quantity minus what came back with its sale's refunds; 0 when its sale was voided. Money given back alone takes no unit back. */
  sold_quantity: string;
  /** Who served its sale. */
  staff_id: string | null;
  /** ISO 4217 currency its sale was charged in. */
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY). */
  currency_decimals: number;
}

export interface SaleListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the number or of the customer's name. */
  search?: string | null;
  /** Only sales of this status. */
  status?: 'completed' | 'voided' | 'refunded' | null;
  /** Only sales paid with this method, in full or in part: its name as the list shows it, in any language and case («Efectivo», «card»). */
  payment_method_name?: string | null;
  /** Part of the customer's name. */
  customer_name?: string | null;
  /** Only this customer's sales. */
  customer_id?: string | null;
  /** Only sales served by this member of Staff. */
  staff_id?: string | null;
  /** Part of the number. */
  number?: string | null;
  /** From this business day (inclusive). */
  date_from?: string | null;
  /** Up to this business day (inclusive). */
  date_to?: string | null;
  /** Total at least, in cents. */
  total_min?: number | null;
  /** Total at most, in cents. */
  total_max?: number | null;
  /** Column to sort by. */
  sort?: 'created_at' | 'number' | 'total' | 'customer_name' | 'status' | 'payment_method_name';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface SaleMethodRow {
  /** Its name as stored, the one a sale keeps. */
  name: string;
  /** Its name in the reader's language. */
  display_name: string;
}

export interface SaleOut {
  /** The sale's id. */
  id: string;
  /** The sale's number, AAAAMMDD-NNNN; not its ticket's, which is `invoice_number`. */
  number: string;
  /** Its business day. */
  business_day: string;
  /** completed, voided or refunded. */
  status: 'completed' | 'voided' | 'refunded';
  /** ticket or invoice. */
  document_type: 'ticket' | 'invoice';
  /** The check it came from. */
  order_id: string | null;
  /** The customer's card. */
  customer_id: string | null;
  /** The customer's name as printed. */
  customer_name: string;
  /** The recipient's tax ID, on a full invoice; empty on a ticket. */
  customer_tax_id: string;
  /** The recipient's address, on a full invoice; empty on a ticket. */
  customer_address: string;
  /** Who served it. */
  staff_id: string | null;
  /** The appointment it charged. */
  appointment_id: string | null;
  /** Prices include VAT. */
  tax_included: boolean;
  /** ISO 4217 currency it was charged in: the business's then, never rewritten. */
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY). */
  currency_decimals: number;
  /** Taxable base in cents. */
  subtotal: number;
  /** Tax in cents. */
  tax_total: number;
  /** Ticket discount in %. */
  discount_percent: string;
  /** Every discount given, in cents. */
  discount_amount: number;
  /** Comps at cost, in cents (empty without the costs). */
  gift_total: number | null;
  /** Total charged, in cents. */
  total: number;
  /** Handed over, in cents. */
  tendered_total: number;
  /** Change given, in cents. */
  change_total: number;
  /** Refunded so far, in cents. */
  refunded_total: number;
  /** What can still be refunded, in cents. */
  refundable_total: number;
  /** Lines paid with a voucher whose session has not come back yet. */
  sessions_to_return: number;
  /** The methods it was paid with, once each in the order they were tendered («Cash + Card»). */
  payment_method_name: string;
  /** Base and tax by fiscal key. */
  breakdown: BreakdownOut[];
  /** Notes. */
  notes: string;
  /** When it was voided. */
  voided_at: string | null;
  /** Who voided it. */
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  /** Why. */
  void_reason: string;
  /** When it was charged. */
  created_at: string;
  /** Who charged it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** Its lines. */
  lines: SaleLineOut[];
  /** Its tenders. */
  payments: SalePaymentOut[];
  /** Its fiscal document, issued by Invoicing in the same charge: issued; pending (Invoicing refused now, e.g. no issuer yet, and issues it later on its own); unavailable (no Invoicing: a ticket without fiscal document). */
  invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** Its fiscal document in Invoicing. */
  invoice_id: string | null;
  /** The number of its fiscal document in its series (TICKET-2026-000001, FACT-2026-000001); empty while it has none. The paper prints it. */
  invoice_number: string;
  /** F2 (ticket) or F1 (invoice); empty while it has none. */
  invoice_type: string;
  /** The code its ticket prints under a QR of its own, for the customer to ask for the full invoice on the business's public page; none for a full invoice or without Invoicing. */
  receipt_code: string | null;
  /** The rectifying invoice of its void, as Invoicing answered; empty if not voided. */
  void_invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** The number of the rectifying invoice of its void. */
  void_invoice_number: string;
  /** A fiscal document of it waits (its own, its void's or a refund's): «Issue now» issues it. */
  documents_pending: boolean;
  /** True: this attempt had already been charged; nothing new was recorded. */
  already: boolean;
  /** The charge only: whether its receipt (or the drawer's order) went to the printing queue, to which printer; not queued, the device prints the screen's paper. */
  printed: PaperOut | null;
}

export interface SalePaymentOut {
  /** The leg's id. */
  id: string;
  /** Order taken. */
  position: number;
  /** Payment method. */
  method_id: string;
  /** Its name as charged (translated if it is a factory one). */
  method_name: string;
  /** cash, card, transfer or other. */
  method_type: 'cash' | 'card' | 'transfer' | 'other';
  /** Amount in cents. */
  amount: number;
  /** Handed over, in cents. */
  tendered: number;
  /** Change given, in cents. */
  change: number;
  /** Reference. */
  reference: string;
  /** What another app added to this leg (a tip), in cents: never part of the sale. */
  extra: number;
  /** What that added amount is (e.g. «Tip»); empty when nothing was added. */
  extra_label: string;
}

/** The PDF of a sale's receipt (or its full invoice), named by its number. */
export interface SalePdfOut {
  /** The file's name: the document's number. */
  filename: string;
  /** The file's type, a PDF. */
  content_type: string;
  /** The PDF, in base64. */
  content_base64: string;
}

export interface SalePrintIn {
  /** The sale's id. */
  sale_id?: string | null;
  /** Its number, e.g. 20261014-0007, when the id is not known. */
  sale?: string | null;
  /** Print it marked «DUPLICATE»: every print from Sales is a copy; only the till's first paper right after charging, when nothing printed it at checkout, is the original. */
  duplicate?: boolean;
}

export interface SaleRefIn {
  /** The sale's id. */
  sale_id?: string | null;
  /** Its number, e.g. 20261014-0007, when the id is not known. */
  sale?: string | null;
}

export interface SaleRow {
  /** The sale's id. */
  id: string;
  /** Number. */
  number: string;
  /** Business day. */
  business_day: string;
  /** When it was charged. */
  created_at: string;
  /** completed, voided or refunded. */
  status: 'completed' | 'voided' | 'refunded';
  /** ticket or invoice. */
  document_type: 'ticket' | 'invoice';
  /** Customer's card. */
  customer_id: string | null;
  /** Customer's name. */
  customer_name: string;
  /** The methods it was paid with, once each in the order they were tendered («Cash + Card»). */
  payment_method_name: string;
  /** The same methods one by one, to find the sale by any of them («Cash», «Card»). */
  payment_methods: string[];
  /** Who served it. */
  staff_id: string | null;
  /** ISO 4217 currency it was charged in. */
  currency: string;
  /** The decimals of its currency as the server counts them (0 in JPY). */
  currency_decimals: number;
  /** Total in cents. */
  total: number;
  /** Tax in cents, as charged: what its refunds gave back left in. */
  tax_total: number;
  /** Refunded in cents. */
  refunded_total: number;
  /** Still refundable, in cents. */
  refundable_total: number;
  /** What it counts as sold, in cents, as the sales figures count it: its total minus what was refunded, also in part; 0 when voided. */
  revenue: number;
  /** The taxable base of what it counts as sold, in cents, as the sales figures count it: its taxable base minus what its refunds' rectifying invoices took off; 0 when voided. */
  revenue_base: number;
  /** The tax of what it counts as sold, in cents, as the sales figures count it: its tax minus what its refunds' rectifying invoices took off; 0 when voided. */
  revenue_tax: number;
  /** Lines paid with a voucher whose session has not come back yet. */
  sessions_to_return: number;
  /** It has a refund, also one of no money (a voucher's session): it is refunded, never voided. */
  has_refunds: boolean;
  /** Its fiscal document: issued, pending, unavailable or none; empty before Sales asked for it. */
  invoice_status: '' | 'issued' | 'pending' | 'unavailable' | 'none';
  /** A fiscal document of it waits (its own, its void's or a refund's): «Issue now» issues it. */
  documents_pending: boolean;
}

/** A sale's receipt to email, as the original or a copy. */
export interface SendReceiptEmailIn {
  /** The sale's id. */
  sale_id?: string | null;
  /** Its number, e.g. 20261014-0007, when the id is not known. */
  sale?: string | null;
  /** Marked «DUPLICATE»: every one sent from Sales is a copy; only the one right after charging is the original. */
  duplicate?: boolean;
  /** The one email address it goes to. From ERPlora's address, one of the recipients its list of emails gives (the business's own people, who forward it); from an address of the business's own, any, such as the customer's. */
  to: string;
  /** An address of the business's own to send it from, one of the senders its list of emails gives; without it, ERPlora sends it on the business's behalf. */
  send_from?: string | null;
  /** A key of the caller's own for THIS email (a new one per email, the same on a retry): asking again with it never sends twice. */
  attempt_key?: string | null;
}

export interface ServiceLineIn {
  /** Quantity, in the product's unit (0.532 kg); 1 by default. */
  quantity?: number | string;
  /** Kitchen and ticket note; an allergy goes to sale.order.set_line_allergy. */
  notes?: string;
  /** Who serves this line (a member of Staff); empty = the check's. */
  staff_id?: string | null;
  /** True: a comp, charged at 0. */
  is_gift?: boolean;
  /** Why it is a comp. */
  gift_reason?: string;
  /** The service's id (Services). */
  service_id?: string | null;
  /** The service's name, when its id is not known. */
  service?: string | null;
  /** Only for a service without a fixed price (from, hourly, variable, free): the amount charged per unit, in cents, within its minimum and maximum. */
  unit_price?: number | null;
  /** The price the check's appointment booked for this service, in cents, whatever the catalog says today; without an appointment it is an open price. */
  booked_price?: number | null;
}

export interface SettingsOut {
  /** Cash methods may be used to charge. */
  allow_cash: boolean;
  /** Card methods may be used to charge. */
  allow_card: boolean;
  /** Bank transfer methods may be used to charge. */
  allow_transfer: boolean;
  /** The till offers Inventory's products. */
  show_products: boolean;
  /** The till offers the services of the Services app. */
  show_services: boolean;
  /** Every sale needs a customer. */
  require_customer: boolean;
  /** Line and ticket discounts may be given. */
  allow_discounts: boolean;
  /** The biggest discount (each one, in %) given without a manager; 100 = no cap. */
  max_discount_percent: number;
  /** Checks may be parked and picked up again. */
  enable_parked_tickets: boolean;
  /** Prices include VAT. */
  default_tax_included: boolean;
  /** The charge starts as an invoice when the customer has a tax id. */
  auto_invoice_with_tax_id: boolean;
  /** The document the charge starts with: ticket or invoice. */
  default_document_type: 'ticket' | 'invoice';
  /** Lines the paper adds under the issuer's name, tax ID and address; without an issuer, first line the name, the rest the address. */
  receipt_header: string;
  /** Receipt footer. */
  receipt_footer: string;
  /** Address (URL) of an image printed under the footer. */
  receipt_footer_image: string;
  /** Address the promotional QR of the receipt opens; empty = none. */
  receipt_marketing_url: string;
  /** Caption of the promotional QR. */
  receipt_marketing_text: string;
  /** The receipt's window offers to send it by email as a PDF. */
  enable_receipt_email: boolean;
  /** The receipt's window offers to share it as a PDF. */
  enable_receipt_share: boolean;
  /** When they were last saved; empty while the factory values apply. */
  updated_at: string | null;
}

/** Only the fields sent change; the rest keep their value. */
export interface SettingsPatchIn {
  /** Cash methods may be used to charge. */
  allow_cash?: boolean | null;
  /** Card methods may be used to charge. */
  allow_card?: boolean | null;
  /** Bank transfer methods may be used to charge. */
  allow_transfer?: boolean | null;
  /** The till offers Inventory's products. */
  show_products?: boolean | null;
  /** The till offers the services of the Services app. */
  show_services?: boolean | null;
  /** Every sale needs a customer. */
  require_customer?: boolean | null;
  /** Line and ticket discounts may be given. */
  allow_discounts?: boolean | null;
  /** The biggest discount (each one, in %) given without a manager; 100 = no cap. */
  max_discount_percent?: number | null;
  /** Checks may be parked and picked up again. */
  enable_parked_tickets?: boolean | null;
  /** Prices include VAT. */
  default_tax_included?: boolean | null;
  /** The charge starts as an invoice when the customer has a tax id. */
  auto_invoice_with_tax_id?: boolean | null;
  /** The document the charge starts with. */
  default_document_type?: 'ticket' | 'invoice' | null;
  /** Lines the paper adds under the issuer's name, tax ID and address; without an issuer, first line the name, the rest the address. */
  receipt_header?: string | null;
  /** Receipt footer. */
  receipt_footer?: string | null;
  /** Address (URL) of an image printed under the footer. */
  receipt_footer_image?: string | null;
  /** Address the promotional QR opens; empty = none. */
  receipt_marketing_url?: string | null;
  /** Caption of the promotional QR. */
  receipt_marketing_text?: string | null;
  /** The receipt's window offers to send it by email as a PDF. */
  enable_receipt_email?: boolean | null;
  /** The receipt's window offers to share it as a PDF. */
  enable_receipt_share?: boolean | null;
}

export interface SplitLineOut {
  /** The check after the split. */
  order: OrderOut;
  /** The lines created (the one split keeps its id). */
  new_line_ids: string[];
}

export interface StaffTotal {
  /** The member of Staff. */
  staff_id: string;
  /** Sales where they served at least one line. */
  sales_count: number;
  /** What their lines charged, in cents. */
  gross_total: number;
  /** Base of their lines, in cents. */
  net_total: number;
  /** Tax of their lines, in cents. */
  tax_total: number;
  /** What the refunds of those sales gave back on their lines, in cents. */
  refunded_total: number;
  /** What their lines charged, refunds taken off, in cents. */
  total_revenue: number;
  /** What of that paid for vouchers they sold, in cents: the money is the sale's, but it is no production of theirs: it counts as each session is done. */
  voucher_sold_total: number;
  /** What the voucher sessions they did are worth, those that came back taken off, in cents: the voucher's price ÷ its sessions, fixed at each charge. No money of the period: it was paid when it was sold. */
  voucher_total: number;
  /** Their revenue without the vouchers they sold, plus the voucher sessions they did, in cents: what their commission is on. */
  production_total: number;
}

export interface StatsOut {
  /** Tickets charged (voided ones aside). */
  count: number;
  /** Revenue in cents, refunds taken off. */
  total_revenue: number;
  /** Average ticket in cents. */
  avg_ticket: number;
  /** Taxable base in cents, refunds taken off. */
  net_total: number;
  /** Tax in cents, refunds taken off. */
  tax_total: number;
  /** Discounts given, in cents. */
  discount_total: number;
  /** Refunded in cents. */
  refunded_total: number;
  /** Sales voided. */
  voided_count: number;
  /** The tax the period's sales were declared with, what its tax figure is named by: vat, igic or ipsi when they all declared it; empty when they declared more than one (or another tax). Without sales, the business territory's. */
  tax_kind: 'vat' | 'igic' | 'ipsi' | null;
  /** One row per payment method that moved money, the one that charged most first; what they are left with adds up to the revenue. */
  by_payment_method: MethodTotal[];
}

export interface TenderOption {
  /** The tender. */
  payment_id: string;
  /** Order taken. */
  position: number;
  /** Its method. */
  method_id: string;
  /** Its method's name. */
  method_name: string;
  /** Its method's type. */
  method_type: 'cash' | 'card' | 'transfer' | 'other';
  /** Charged in cents. */
  charged: number;
  /** Already refunded on it, in cents. */
  refunded: number;
  /** Still refundable on it, in cents. */
  remaining: number;
  /** Whether it can go back through its own method. */
  refundable: boolean;
  /** Why not, if it cannot. */
  reason: '' | 'already_refunded' | 'method_unavailable';
}

export interface TodayOut {
  /** Today's business day. */
  day: string;
  /** Sold today, in cents. */
  total: number;
  /** Tickets today. */
  tickets: number;
}

export interface VoidIn {
  /** The sale's id. */
  sale_id?: string | null;
  /** Its number, e.g. 20261014-0007, when the id is not known. */
  sale?: string | null;
  /** Why the sale is voided (mandatory). */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Today's date in the business's time zone: the business day sales are numbered and counted in. */
    'sale.business_day.get': { input: Record<string, never>; output: BusinessDayOut };
    /** How much a charge would come to, without charging or writing anything: an open check (all of it or some lines) or loose lines. The same arithmetic as sale.sale.complete: total, taxable base, tax by rate, discounts and comps in cents, and each line. */
    'sale.checkout.preview': { input: PreviewIn; output: PreviewOut };
    /** What the apps turned on add to a charge between its amount and its payments, a tip for one, in their order. None when no app adds anything, and then a charge takes nothing on top of the sale. */
    'sale.checkout.steps': { input: Record<string, never>; output: CheckoutStepsOut };
    /** Adds a section to the till's open-price sheet: the name the cashier reads, the tax category it charges at (key, name or alias) and its position. */
    'sale.department.create': { input: DepartmentIn; output: DepartmentOut };
    /** Retires a section of the open-price sheet, named by its id or its name; the lines already sold keep their name and VAT. */
    'sale.department.delete': { input: DepartmentRefIn; output: DepartmentOut };
    /** One section of the till's open price, by its name: the tax category it charges at, its rate today and its place in the sheet. */
    'sale.department.get': { input: DepartmentRefIn; output: DepartmentOut };
    /** Lists the sections of the till's open-price sheet in the order they are shown, with the tax category each one charges at and its rate today. */
    'sale.department.list': { input: DepartmentListIn; output: Page_DepartmentOut_ };
    /** Changes the name, the tax category or the position of a section of the open-price sheet, named by its id or its current name. What was already sold keeps the name and the VAT it was charged with. */
    'sale.department.update': { input: DepartmentUpdateIn; output: DepartmentOut };
    /** The emails the receipt of one sale was sent in, the newest first: to which address, when and whether each left. One that did not leave says why; the email on the card of the sale's customer comes too. */
    'sale.email.list': { input: ReceiptEmailListIn; output: ReceiptEmailListOut };
    /** Emails a sale's receipt or invoice as a PDF, the original or a copy, to one address. From ERPlora's address it goes only to one of the business's people, who forwards it; from one of the business's own, to anybody. It leaves in a moment and cannot be called back: sale.email.list tells whether it left. The same attempt_key on a retry never sends twice. */
    'sale.email.send': { input: SendReceiptEmailIn; output: ReceiptEmailOut };
    /** The business's name, tax ID and address as receipts and bills print them, with the receipt header under them. For a sale, those of the issuer of its fiscal document; without one, today's issuer in Invoicing. */
    'sale.letterhead.get': { input: LetterheadIn; output: LetterheadOut };
    /** Adds a menu of Menus (by id or name) to an open check, with the dishes picked in each course. Menus checks the courses and prices it: its closed price plus the supplements, frozen on the line; the kitchen receives its dishes. */
    'sale.order.add_combo_line': { input: OrderAddComboLineIn; output: OrderOut };
    /** Adds a product of the catalog (by id, SKU or name) to an open check, with its quantity in the product's unit. The price is the catalog's and stays frozen on the line. An open price goes through sale.order.add_open_line, a service through sale.order.add_service_line and a menu through sale.order.add_combo_line. */
    'sale.order.add_line': { input: OrderAddLineIn; output: OrderOut };
    /** Adds an open-price line to an open check: the amount typed, charged at a section's VAT (or a tax category's when there are no sections). It needs the open-price permission. */
    'sale.order.add_open_line': { input: OrderAddOpenLineIn; output: OrderOut };
    /** Adds a service of Services (by id or name) to an open check. A fixed-price service takes its price; one without it (from, hourly, variable, free) needs the amount charged, within its minimum and maximum. Its tax category is the service's. */
    'sale.order.add_service_line': { input: OrderAddServiceLineIn; output: OrderOut };
    /** Pays a line of a service of an open check with one session of a customer's voucher: the session is held for the line and the line is charged at 0. One unit per line (sale.order.split_line first); the voucher comes from service.grant.tender_options, and the sale must then be charged to the voucher's owner. sale.order.remove_voucher undoes it. */
    'sale.order.apply_voucher': { input: OrderApplyVoucherIn; output: OrderOut };
    /** Sends the pending lines of an open check to the kitchen as a new round; sending twice sends nothing twice. The label is what the kitchen reads as the check's name. */
    'sale.order.fire': { input: OrderFireIn; output: OrderFireOut };
    /** One check by its id, with the lines left to charge, its ticket discount and its provisional total. Each line comes with its frozen price, quantity, discount, comp, note, professional and kitchen round. */
    'sale.order.get': { input: OrderRefIn; output: OrderOut };
    /** Lists the open checks (a table's, a tab, a parked ticket: what is still to charge), or those of another status, newest first, with their title and total. */
    'sale.order.list': { input: OrderListIn; output: Page_OrderRow_ };
    /** Joins two open checks: every unpaid line of the first moves to the second (what was sent to the kitchen keeps its round) and the first ends voided. Repeating it changes nothing. */
    'sale.order.merge': { input: OrderMergeIn; output: OrderOut };
    /** Notes that an open check's bill was printed on the device itself, when no receipt printer took it. The check records it as a bill from the printer, and its table shows the bill requested. */
    'sale.order.note_bill': { input: OrderRefIn; output: BillNoteOut };
    /** Opens a check (an open ticket), empty or with lines: catalog products, services, menus and, with the open-price permission, open-price lines. Each line's price is frozen on it. An appointment has one open check at a time: opening it again answers that check and adds nothing. */
    'sale.order.open': { input: OrderOpenIn; output: OrderOut };
    /** Prints the bill of an open check for the table (not an invoice: no number, no payment) on the receipt printer, once per call. When it cannot be printed it fails with the reason. waits_for_device tells whether it waits in the queue for a device to print it. Its table shows on the floor plan that the bill was requested until the check is charged in full. */
    'sale.order.print_bill': { input: OrderRefIn; output: PaperOut };
    /** Removes a line of an open check that was not sent to the kitchen yet; a line already sent is voided with a reason instead (sale.order.void_line). */
    'sale.order.remove_line': { input: OrderLineRefIn; output: OrderOut };
    /** Undoes the voucher of a line of an open check: its session goes back to the voucher and the line is charged at its price again. Only before the sale is charged. */
    'sale.order.remove_voucher': { input: OrderLineRefIn; output: OrderOut };
    /** Links an open check to the appointment it charges, or unlinks it: charging the check then tells the diary. */
    'sale.order.set_appointment': { input: OrderSetAppointmentIn; output: OrderOut };
    /** Sets the ticket discount of an open check: a percentage (0 removes it) and/or a fixed amount in cents. Above the business's cap it is refused; a manager sets a bigger one with sale.order.set_discount_over_limit. */
    'sale.order.set_discount': { input: OrderSetDiscountIn; output: OrderOut };
    /** The same ticket discount as sale.order.set_discount, for one bigger than the business's cap, with a manager's permission. The check remembers who approved it. */
    'sale.order.set_discount_over_limit': { input: OrderSetDiscountIn; output: OrderOut };
    /** Sets the title of an open check (Table 4, Ana — terrace): how it is recognised among the open checks. */
    'sale.order.set_label': { input: OrderSetLabelIn; output: OrderOut };
    /** Marks a guest's allergy on their dish: every allergen of the fourteen they must not eat (gluten for a celiac). The line is of an open check and not yet sent to the kitchen. An empty list takes it off. The kitchen gets it with the dish, and the check says which of them the dish contains. It is not health data of the customer's card and needs no consent of theirs. */
    'sale.order.set_line_allergy': { input: OrderSetLineAllergyIn; output: OrderOut };
    /** Sets the discount in % of a pending line of an open check (0 removes it). Above the business's cap it is refused; a manager sets a bigger one with sale.order.set_line_discount_over_limit. */
    'sale.order.set_line_discount': { input: OrderSetLineDiscountIn; output: OrderOut };
    /** The same line discount as sale.order.set_line_discount, for one bigger than the business's cap, with a manager's permission. The line remembers who approved it. */
    'sale.order.set_line_discount_over_limit': { input: OrderSetLineDiscountIn; output: OrderOut };
    /** Sets who did a pending line of an open check (a member of Staff), or empty for the check's professional; the money does not change. */
    'sale.order.set_line_staff': { input: OrderSetLineStaffIn; output: OrderOut };
    /** Sets who serves an open check (a member of Staff), or empty for whoever holds the session. The lines added from then on, its kitchen ticket and its sale are theirs. */
    'sale.order.set_staff': { input: OrderSetStaffIn; output: OrderOut };
    /** Splits an open check in two: the lines named move whole (amount, VAT and kitchen round) to a new check, or none for a blank one; both add up to the original. */
    'sale.order.split': { input: OrderSplitIn; output: OrderSplitOut };
    /** Splits a pending line of N whole units (2 to 50) of an open check into N lines of one unit, the check worth the same. The line keeps its id and the new ones come back. */
    'sale.order.split_line': { input: OrderLineRefIn; output: SplitLineOut };
    /** Changes a line of an open check: its quantity, whether it is a comp (charged at 0, with a reason) and its note. A line already sent to the kitchen only takes or loses the comp. The amount comes from the line's frozen price. */
    'sale.order.update_line': { input: OrderUpdateLineIn; output: OrderOut };
    /** Void (delete) an open check with nothing on it: it is kept as voided, never erased. One with something ordered or charged is voided with sale.order.void_ordered. */
    'sale.order.void': { input: OrderRefIn; output: OrderVoidedOut };
    /** Voids a line of an open check already sent to the kitchen, with a mandatory reason: it leaves the check and the kitchen is told. The line keeps the reason, who and when. A line not sent yet is removed with sale.order.remove_line. */
    'sale.order.void_line': { input: OrderVoidLineIn; output: OrderOut };
    /** Void (delete) an open check with something ordered or charged on it: it is kept as voided, never erased, and what was already charged stays in its sales. Whoever may not void asks for it all the same: a manager approves it with their PIN on that device. */
    'sale.order.void_ordered': { input: OrderRefIn; output: OrderVoidedOut };
    /** Adds a payment method to the charge sheet (Bizum, bank transfer, vouchers…) with its type: cash, card, transfer or other. Without a type it is cash: it counts in the till, and in Spain a charge in cash is limited from 1,000 €. */
    'sale.payment_method.create': { input: PaymentMethodIn; output: PaymentMethodOut };
    /** Lists the active payment methods the till charges with, in the order of the charge sheet, with their type and whether the till settings let them charge today. sale.sale.payment_methods lists every active one, also those the till does not offer. */
    'sale.payment_method.list': { input: PaymentMethodListIn; output: Page_PaymentMethodOut_ };
    /** The till settings, readable by whoever sells: the same as sale.settings.get, which needs the permission to manage them. Payment methods allowed, products and services shown, customer required, discounts and their cap, parked checks, prices with VAT or not, the default document and the receipt's texts. */
    'sale.pos_settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Adds a quick note to the till (no salt): a chip of the line-note sheet, at a position. */
    'sale.quick_note.create': { input: QuickNoteIn; output: QuickNoteOut };
    /** Retires a quick note of the till, named by its id or its text; the notes already written keep their text. */
    'sale.quick_note.delete': { input: QuickNoteRefIn; output: QuickNoteOut };
    /** One quick note of the till, by its text, and its place among them. */
    'sale.quick_note.get': { input: QuickNoteRefIn; output: QuickNoteOut };
    /** Lists the quick notes the till's line-note sheet offers, in the order they are shown. */
    'sale.quick_note.list': { input: QuickNoteListIn; output: Page_QuickNoteOut_ };
    /** Changes the text or the position of a quick note of the till, named by its id or its current text. */
    'sale.quick_note.update': { input: QuickNoteUpdateIn; output: QuickNoteOut };
    /** The name of one record a write of Sales takes by its id (a check, a line, a section, a member of Staff…): exactly one id per call, named as the screens name it. */
    'sale.record.get': { input: RecordRefIn; output: BaseRecordNameOut };
    /** The refund recorded with a refund attempt's key, if any: a retry whose answer was lost recovers it instead of refunding twice. */
    'sale.refund.by_idempotency_key': { input: RefundByKeyIn; output: RefundByKeyOut };
    /** Lists the refunds of a sale, newest first, with their amount, reason and who made them; sale.sale.list finds the sale. */
    'sale.refund.list': { input: SaleRefIn; output: RefundListOut };
    /** What a sale can still give back, read before sale.sale.refund: per tender and per line, what was charged, what already went back and what is left. Each tender says whether it can go back through its own method; and what else goes back when nothing is left to refund (the sale's tip). */
    'sale.refund.options': { input: SaleRefIn; output: RefundOptionsOut };
    /** The sale recorded with a charge attempt's key, if any: a charge whose answer was lost resolves to the very sale it created instead of a second one. */
    'sale.sale.by_idempotency_key': { input: SaleByKeyIn; output: SaleByKeyOut };
    /** What each professional sold in a period of business days, for the per-professional close and its commissions. Their lines (a line's own professional wins over the sale's), the sales they served, gross, base and tax in cents, what refunds gave back on their lines and the revenue left; what of it paid for vouchers they sold; what the voucher sessions they did are worth; and their production, the revenue without the vouchers sold plus the sessions. */
    'sale.sale.by_staff': { input: PeriodIn; output: ByStaffOut };
    /** Charges a sale: an open check (all its lines, or some for a partial charge) or loose lines (a counter sale). What an open check has not sent to the kitchen yet goes to it first; the sessions of the lines paid with a voucher are spent with it. Payments: cash with what was handed over, others for the exact amount, or split. The server prices, taxes and numbers it: a ticket up to 3,000 €; above, or on request, an invoice, which needs the customer's name, tax ID and address. The same idempotency_key on a retry never charges twice. */
    'sale.sale.complete': { input: CompleteIn; output: SaleOut };
    /** The same charge as sale.sale.complete, for a sale with a discount bigger than the business's cap: it needs a manager's permission. */
    'sale.sale.complete_over_limit': { input: CompleteIn; output: SaleOut };
    /** One sale by its id or its number: header, lines with their VAT, tenders, the tax breakdown, what was refunded and, if voided, why. Each tender says what was handed over and the change. */
    'sale.sale.get': { input: SaleRefIn; output: SaleOut };
    /** Issues now the fiscal documents of a sale (by its id or number) that wait because Invoicing could not issue them at the charge, the void or a refund. In order: its ticket or invoice, then the rectifying invoices of its void or its refunds, each with the caller's session. A refusal says why and keeps nothing; with nothing waiting, nothing happens. */
    'sale.sale.issue_documents': { input: SaleRefIn; output: SaleOut };
    /** What was sold each of the last seven business days, today included, oldest first, in cents; 0 on a day without sales. */
    'sale.sale.last_7_days': { input: Record<string, never>; output: LastDaysOut };
    /** Lists the sales, newest first by default, searched by number or customer's name. Filters by status, payment method (any of its tenders), customer, professional, business days (inclusive) and total in cents; sale.sale_line.list lists what they sold, line by line. */
    'sale.sale.list': { input: SaleListIn; output: Page_SaleRow_ };
    /** The payment methods the sales can be filtered by: every active one, also those the till does not offer, such as the online payment. */
    'sale.sale.payment_methods': { input: PaymentMethodListIn; output: Page_SaleMethodRow_ };
    /** The receipt or the invoice of one sale as a PDF file for the person to keep, as its paper prints it; ``duplicate`` marks it as a copy. */
    'sale.sale.pdf': { input: SalePrintIn; output: SalePdfOut };
    /** Prints a sale's receipt (or its full invoice) again on the receipt printer, marked as a duplicate, by the sale's id or number. When it cannot be printed (no receipt printer, its fiscal document still pending) it fails with the reason. waits_for_device tells whether it waits in the queue for a device to print it. It creates no sale nor fiscal document. */
    'sale.sale.print': { input: SalePrintIn; output: PaperOut };
    /** Refunds a charged sale (by its id or number), whole or in part, with a mandatory reason. How much goes back on each of its tenders (never more than each charged minus what it already returned; another method if the original is gone) and, if the customer returns them, which lines and how many units; sale.refund.options gives the tender and line ids. A line paid with a voucher gives its session back, also with no money. The same idempotency_key on a retry never refunds twice. */
    'sale.sale.refund': { input: RefundIn; output: RefundOut };
    /** How the business did in a period of business days: tickets, revenue, base and tax, average ticket, discounts, refunds and voids, in cents. The days are inclusive and empty means all; refunds are taken off. Also what each payment method took, gave back and is left with, and the tax the sales were declared with (VAT, IGIC, IPSI; empty when they mix taxes). */
    'sale.sale.stats': { input: PeriodIn; output: StatsOut };
    /** What was sold today (the business day) in cents, refunds taken off, and how many tickets. */
    'sale.sale.today': { input: Record<string, never>; output: TodayOut };
    /** Voids a charged sale (by its id or number) with a mandatory reason, before any money went back. It is kept, marked voided with who, when and why; the voucher sessions it spent go back, and stock and the customer's history are corrected. A sale with refunds is refunded instead; one charged as a full invoice is corrected with a credit note. */
    'sale.sale.void': { input: VoidIn; output: SaleOut };
    /** The products and services customers took, one row per line, a page at a time: its number and day, quantity, price and amount, less what came back. Searched by name, number or customer, with the same filters as the list they belong to. It says when and where something went; a page is never added up for what goes best, which Reports calculates over every line. */
    'sale.sale_line.list': { input: SaleLineListIn; output: Page_SaleLineRow_ };
    /** The till settings, for whoever manages them; sale.pos_settings.get reads the same for whoever sells. Payment methods allowed, products and services shown, customer required, discounts and their cap, parked checks, prices with VAT or not, the default document and the receipt's texts. */
    'sale.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the till settings: only the fields sent, the rest keep their value. Which payment types charge, products and services shown, customer required, discounts and their cap (in %, per discount), parked checks, prices with VAT, the default document (ticket or invoice) and the receipt's texts. */
    'sale.settings.update': { input: SettingsPatchIn; output: SettingsOut };
  }
}
