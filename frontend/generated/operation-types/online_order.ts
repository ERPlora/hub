// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BaseQrCardsFileOut {
  /** The file's name, in the language of whoever asks for it. */
  filename: string;
  /** The file's type, a PDF. */
  content_type: string;
  /** The PDF, in base64. */
  content_base64: string;
}

export interface BaseQrFileIn {
  /** png (to print) or svg (to scale). */
  format?: 'png' | 'svg';
}

export interface BaseQrOut {
  format: 'png' | 'svg';
  /** The address the QR opens. */
  url: string;
  content_type: string;
  filename: string;
  content_base64: string;
}

/** Who orders delivery, where it goes, and when it is delivered today. */
export interface DeliveryIn {
  /** The customer's name. */
  name: string;
  /** The customer's phone, as they typed it. */
  phone: string;
  /** When it is delivered today, HH:MM on the business's clock. */
  time: string;
  /** Where it goes: street, number, floor and door. */
  address: string;
  /** The address's postal code, which chooses the delivery zone. */
  postal_code: string;
}

export interface DeliveryZoneDeletedOut {
  /** The delivery zone deleted. */
  id: string;
}

export interface DeliveryZoneIn {
  /** The zone's name, e.g. Centre. */
  name: string;
  /** The postal codes it delivers to, as the customer writes them; each one in one zone at most. */
  postal_codes: string[];
  /** What the dishes must add up to as the customer pays them, VAT included, in cents and without the delivery charge; 0, no minimum. */
  min_order?: number;
  /** What delivering costs, in cents, as the business writes its prices: VAT included, or without it when its prices do not carry it; 0, free. */
  delivery_fee?: number;
}

export interface DeliveryZoneListIn {
  /** How many zones to return (1 to 100). */
  limit?: number;
  /** How many zones to skip, to read the next pages. */
  offset?: number;
}

export interface DeliveryZoneOut {
  /** The delivery zone. */
  id: string;
  /** Its name. */
  name: string;
  /** Its postal codes, in order. */
  postal_codes: string[];
  /** What the dishes must add up to as the customer pays them, VAT included, in cents and without the delivery charge; 0, no minimum. */
  min_order: number;
  /** What delivering costs, in cents, as the business writes its prices: VAT included, or without it when its prices do not carry it; 0, free. */
  delivery_fee: number;
}

export interface DeliveryZonePage {
  /** The zones of this page, by name. */
  rows: DeliveryZoneOut[];
  /** How many zones there are, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The zones skipped before this page. */
  offset: number;
}

export interface DeliveryZonePatchIn {
  /** The delivery zone, by its id (find it with online_order.delivery_zone.list). */
  id: string;
  /** The new name. */
  name?: string | null;
  /** Every postal code of the zone, which replace the ones it has: to add one, send it with the ones it already has. */
  postal_codes?: string[] | null;
  /** What the dishes must add up to as the customer pays them, VAT included, in cents and without the delivery charge; 0, no minimum. */
  min_order?: number | null;
  /** What delivering costs, in cents, as the business writes its prices: VAT included, or without it when its prices do not carry it; 0, free. */
  delivery_fee?: number | null;
}

export interface DeliveryZoneRefIn {
  /** The delivery zone, by its id (find it with online_order.delivery_zone.list). */
  id: string;
}

export interface MenuChoiceOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The dish as the set menu offers it: what the order names when it is picked. */
  id: string;
  /** Its product, whose options are read as a dish's. */
  product_id: string;
  /** The dish one picks. */
  name: string;
  /** What picking it adds to the menu's price. */
  price_delta: number;
}

export interface MenuComboOut {
  /** The menu, of Menus and combos. */
  id: string;
  /** Its name. */
  name: string;
  /** Its closed price. */
  price: number;
  /** Where its photo is served; empty: it has none. */
  image_url: string;
  /** Its courses, in their order. */
  courses: MenuCourseOut[];
}

export interface MenuCourseOut {
  /** The course. */
  id: string;
  /** The course («Starters»). */
  name: string;
  /** Dishes to pick at least. */
  min_choices: number;
  /** Dishes to pick at most. */
  max_choices: number;
  /** Whether one dish may be picked more than once. */
  allow_repeat: boolean;
  /** The dishes on offer, those sold out left out. */
  choices: MenuChoiceOut[];
}

export interface MenuGroupOut {
  /** The category's name; empty for the dishes in none. */
  name: string;
  /** Its dishes, by name. */
  items: MenuItemOut[];
}

export interface MenuItemOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** What its quantity counts: «ud», whole portions; kg, l, h…, a measure typed with decimals. */
  unit: string;
  /** The smallest change of its quantity: 1 a portion, 0.001 a kilo, 0.25 an hour. */
  step: string;
  /** How much of pricing_unit its price is for. */
  price_quantity: string;
  /** The unit its price is for. */
  pricing_unit: string;
  /** How many of its price's quantity one of its unit is, as [numerator, denominator]: a quantity comes to price × quantity × ratio, rounded once to the cent. */
  price_ratio: [number, number];
  /** The dish, a product of Inventory. */
  id: string;
  /** Its name. */
  name: string;
  /** What it is, under its name; empty: nothing said. */
  description: string;
  /** Its price. */
  price: number;
  /** Where its photo is served; empty: it has none. */
  image_url: string;
}

export interface MenuZoneOut {
  /** The postal codes the zone delivers to, as they are kept. */
  postal_codes: string[];
  /** What the dishes must add up to, without the charge. */
  min_order: number;
  /** What delivering there costs; 0, free. */
  delivery_fee: number;
}

export interface OptionGroupOut {
  /** The group. */
  id: string;
  /** The group («Sauces»). */
  name: string;
  /** Options to choose at least; 1 or more = required. */
  min_choices: number;
  /** Options to choose at most; 0 = no ceiling. */
  max_choices: number;
  /** Whether one option may be chosen more than once. */
  allow_repeat: boolean;
  /** Its options, in their order. */
  options: OptionOut[];
}

export interface OptionOut {
  /** Its allergens, by their codes, in the order of the list. */
  allergens: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The option: what the order names when it is chosen. */
  id: string;
  /** The option («Aioli»). */
  name: string;
  /** What it adds to the dish's price. */
  price_delta: number;
}

export interface OrderDecidedOut {
  /** The order. */
  id: string;
  /** accepted: it is on a check (its table's, or its own if ordered ahead) and in the kitchen; rejected: in neither. */
  status: 'accepted' | 'rejected';
  /** The check it went into, in Sales; none when rejected. */
  sale_order_id: string | null;
}

export interface OrderListIn {
  /** How many orders to return (1 to 100). */
  limit?: number;
  /** How many orders to skip, to read the next pages. */
  offset?: number;
}

export interface OrderRefIn {
  /** The order waiting, by its id: online_order.order.list gives it. */
  id: string;
}

/** Who orders ahead for pickup, and when they come today. */
export interface PickupIn {
  /** The customer's name. */
  name: string;
  /** The customer's phone, as they typed it. */
  phone: string;
  /** When they pick it up today, HH:MM on the business's clock. */
  time: string;
}

export interface PublicCancelIn {
  /** The code the table's QR carries. */
  code: string;
  /** The order, as the send answered it to this phone. */
  id: string;
}

export interface PublicCancelledOut {
  /** The order. */
  id: string;
  /** cancelled: nobody waits for it and it goes on no check. */
  status: 'cancelled';
}

export interface PublicCodeIn {
  /** The code the table's QR carries; none on the page to order ahead. */
  code?: string | null;
}

export interface PublicMenuOut {
  /** The business's name, as erplora.com registered it; empty in a demo. */
  business_name: string;
  /** The table's number; none on the page to order ahead. */
  table_number: string | null;
  /** The table's zone, if it has one. */
  zone_name: string | null;
  /** Whether the table may send orders now: false outside the opening hours when the business takes orders only within them. */
  ordering_open: boolean;
  /** Whether ordering ahead for pickup is off because the business turned it off; with delivery off too, only the business's name comes. Always false for a table. */
  pickup_off: boolean;
  /** Whether ordering ahead for delivery is off: turned off, or without delivery zones. Always false for a table. */
  delivery_off: boolean;
  /** Where it delivers, while ordering ahead for delivery is on: each zone's postal codes, minimum and charge. None for a table. */
  delivery_zones: MenuZoneOut[];
  /** The dishes on sale shown on the menu, by category in their order. */
  groups: MenuGroupOut[];
  /** The menus on sale; none while Menus and combos is off. */
  combos: MenuComboOut[];
  /** Whether the order's total is asked of online_order.public.quote: the business's prices do not carry the VAT, so each price shown comes with it and the till adds it once on each rate's lines. */
  quoted_total: boolean;
}

export interface PublicOptionsIn {
  /** The code the table's QR carries; none on the page to order ahead. */
  code?: string | null;
  /** A dish of the menu, or of a set menu on it. */
  product_id: string;
}

export interface PublicOptionsOut {
  /** The dish. */
  product_id: string;
  /** Its modifier groups; none while Modifiers is off. */
  groups: OptionGroupOut[];
}

export interface PublicOrderOut {
  /** The order. */
  id: string;
  /** pending: the staff has yet to decide it; accepted: it is in the table's check; rejected; cancelled by the customer. */
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  /** What it was ordered for. */
  channel: 'dine_in' | 'takeaway' | 'delivery';
  /** When it is picked up or delivered, the business's HH:MM; none for a table's. */
  time: string | null;
  /** What it orders, in the order sent. */
  lines: WaitingLineOut[];
  /** At the menu's prices, with the delivery charge. */
  total: number;
  /** When it was sent. */
  created_at: string;
}

export interface PublicOrdersIn {
  /** The code the table's QR carries; none on the page to order ahead. */
  code?: string | null;
  /** The orders this phone sent from the table, as the send answered. */
  ids: string[];
}

export interface PublicOrdersOut {
  /** Those of the ids that are the code's table's, or ordered ahead without one, newest first. */
  orders: PublicOrderOut[];
}

export interface PublicQuoteIn {
  /** The code the table's QR carries; none on the page to order ahead. */
  code?: string | null;
  /** What the order asks for. */
  lines: SendLineIn[];
  /** Without a table's code, where a delivery goes: its zone's charge is added. */
  postal_code?: string | null;
}

export interface PublicQuoteOut {
  /** What the dishes come to, as the till charges them. */
  dishes: number;
  /** What each line comes to in the total, in the order's order: the till's share of each, which add up to the total with the delivery charge. */
  lines: number[];
  /** The delivery charge's share of the total; 0 without one. */
  delivery_fee: number;
  /** What the order comes to with its delivery charge, as the till charges it. */
  total: number;
}

export interface PublicSendIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The code the table's QR carries; none on the page to order ahead. */
  code?: string | null;
  /** What the table orders. */
  lines: SendLineIn[];
  /** Without a table's code: who orders ahead for pickup, and when. */
  pickup?: PickupIn | null;
  /** Without a table's code: who orders delivery, where it goes, and when. */
  delivery?: DeliveryIn | null;
}

export interface PublicSentOut {
  /** The order. */
  id: string;
  /** accepted: it went into the table's open check; pending: it waits for the staff to accept it. */
  status: string;
  /** What it comes to, as the server priced it. */
  total: number;
}

export interface QrPrintOut {
  /** The print job Printing queued, in Printing's queue. */
  job_id: string;
  /** The receipt printer that prints the card, as the business named it. */
  printer: string | null;
  /** No device prints that printer now: the card waits in its queue until one set up in Printing › Devices does. */
  waits_for_device: boolean;
}

export interface QrTableRefIn {
  /** The table's id. */
  id?: string | null;
  /** The table's number (or its name), when its id is not known, e.g. «4». */
  table?: string | null;
  /** The name of the table's zone, when the same number is in several zones. */
  zone?: string | null;
}

export interface SendChoiceIn {
  /** A dish of a set menu's course, as the menu names it. */
  option_id: string;
  /** How many times it is picked in one set menu. */
  quantity?: number;
  /** The dish's options chosen, in the order chosen. */
  option_ids?: string[];
}

/** A dish or a set menu as the customer picked it: by ids only, never a price. */
export interface SendLineIn {
  /** A dish of the menu. */
  product_id?: string | null;
  /** The dish's options chosen, in the order chosen. */
  option_ids?: string[];
  /** A set menu of the menu. */
  combo_id?: string | null;
  /** The set menu's dishes picked, course by course. */
  choices?: SendChoiceIn[];
  /** How many of it in its unit: whole portions, at most 20, of a dish sold by the unit and of a set menu; of a dish sold by a measure, that measure on its unit's step (0.532 kg). */
  quantity?: number | string;
  /** A note for the kitchen («no salt»). */
  notes?: string;
}

export interface SettingsIn {
  /** Every order a table sends from its QR goes into the table's check and on to the kitchen on its own, the first one of a table without a check too; off, that first one waits for the staff. */
  auto_accept?: boolean | null;
  /** Tables may send orders only within the business's opening hours (Schedules). */
  only_when_open?: boolean | null;
  /** Customers may order ahead for pickup from the business's pickup address; off, that address says the business is not taking pickup orders now. */
  pickup_orders?: boolean | null;
  /** Customers may order ahead for delivery to the postal codes of the delivery zones; off, nobody can order delivery. */
  delivery_orders?: boolean | null;
}

export interface SettingsOut {
  /** Orders go in on their own, the first one of a table without a check too. */
  auto_accept: boolean;
  /** Tables send orders only within the business's opening hours. */
  only_when_open: boolean;
  /** Customers may order ahead for pickup from the pickup address. */
  pickup_orders: boolean;
  /** Customers may order ahead for delivery to the delivery zones. */
  delivery_orders: boolean;
  /** The pickup address, the business's one for ordering ahead for pickup: it has no table's code and never changes. */
  pickup_url: string;
  /** Whether the business's usual week in Schedules is its own; false while it is the default one nobody confirmed (Monday to Friday, 9:00 to 18:00). */
  hours_confirmed: boolean;
}

export interface TableCheckIn {
  /** The code the table's QR carries. */
  code: string;
}

export interface TableCheckLineOut {
  /** The line, in Sales. */
  id: string;
  /** What was served. */
  name: string;
  /** How many. */
  quantity: string;
  /** What the quantity counts. */
  unit: string;
  /** What it was served with. */
  modifiers: string[];
  /** The dishes of a set menu. */
  components: string[];
  /** An option on a line of its own, under its dish. */
  is_child: boolean;
  /** What the line comes to. */
  amount: number;
}

export interface TableCheckOut {
  /** Whether the customer may pay the table's check by card now. */
  payable: boolean;
  /** Why not, when not. */
  reason: 'off' | 'currency' | 'customer_required' | 'paid' | 'closed' | 'no_check' | 'split' | null;
  /** The table's open check, to pay; none when it may not be paid by card. */
  order_id: string | null;
  /** The check's title, «Mesa 4». */
  title: string;
  /** The check's version, to pay what the customer has before them; none when it may not be paid by card. */
  version: number | null;
  /** What the table's open checks have left to charge, whoever rang each line up; none without one. */
  lines: TableCheckLineOut[];
  /** What the check's discount takes off. */
  discount: number;
  /** What the table's check comes to. */
  total: number;
  /** The business's currency (ISO 4217). */
  currency: string;
}

export interface TableCodeListIn {
  /** How many tables to return (1 to 100). */
  limit?: number;
  /** How many tables to skip, to read the next pages. */
  offset?: number;
}

export interface TableCodeOut {
  /** The table's id, in Tables. */
  table_id: string;
  /** The table as the floor plan names it: its number with its zone («5 (Terrace)»). */
  table: string;
  /** The table's number. */
  number: string;
  /** The table's zone, if it has one. */
  zone_name: string | null;
  /** The code its QR carries; none until its QR is generated the first time. */
  code: string | null;
  /** The address of the table's page, which its QR opens; none without a code. */
  url: string | null;
  /** When its code was generated; none without a code. */
  issued_at: string | null;
}

export interface TableCodePage {
  /** The tables of this page, in the floor plan's order. */
  rows: TableCodeOut[];
  /** How many tables there are, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The tables skipped before this page. */
  offset: number;
}

export interface TablePayIn {
  /** The code the table's QR carries. */
  code: string;
  /** The table's check the customer pays, as the page read it. */
  order_id: string;
  /** The check's version the customer had before them. */
  version: number;
}

export interface TablePayOut {
  /** The payment, which the page asks about while the customer pays. */
  id: string;
  /** Redsys's payment page, where the browser posts the form. */
  url: string;
  /** The signed form's fields, by the names Redsys reads. */
  fields: Record<string, string>;
}

export interface TablePaymentIn {
  /** The code the table's QR carries. */
  code: string;
  /** A payment this phone started from the table's page. */
  id: string;
}

export interface TablePaymentOut {
  /** The payment. */
  id: string;
  /** How it is going. */
  status: 'unconfirmed' | 'paid' | 'not_paid' | 'refund_pending' | 'refunded' | 'partly_refunded' | 'test';
  /** What the customer pays. */
  amount: number;
  /** When the customer went to pay. */
  started_at: string;
}

export interface TableQrCardsIn {
  /** Only these tables, by id; without them, every table. A table without a QR yet is left out. */
  table_ids?: string[] | null;
}

export interface WaitingCountOut {
  /** How many orders are waiting for the staff. */
  count: number;
}

export interface WaitingLineOut {
  /** How many of it, in its unit. */
  quantity: string;
  /** What the quantity counts: «ud», portions; kg, l, h…, a measure. */
  unit: string;
  /** The dish or the set menu. */
  name: string;
  /** Its options, or the set menu's dishes («2× Lentils» when picked twice). */
  picks: string[];
  /** The customer's note for the kitchen; empty: none. */
  notes: string;
}

export interface WaitingOrderOut {
  /** The order. */
  id: string;
  /** dine_in: a table's order; takeaway: ordered for pickup; delivery: ordered for delivery. */
  channel: 'dine_in' | 'takeaway' | 'delivery';
  /** Its table, in Tables; none when ordered ahead. */
  table_id: string | null;
  /** The table as the floor plan names it: its number with its zone («5 (Terrace)»); none if it was deleted. */
  table: string | null;
  /** The table's number; none if it was deleted. */
  number: string | null;
  /** The table's zone, if it has one. */
  zone_name: string | null;
  /** Who ordered it ahead, from their card; none for a table's. */
  customer_name: string | null;
  /** Their phone, from their card; none for a table's. */
  customer_phone: string | null;
  /** When it is picked up or delivered, with its time zone; none for a table's. */
  pickup_at: string | null;
  /** Where it is delivered; none unless for delivery, empty once erased. */
  address: string | null;
  /** The address's postal code; none unless for delivery. */
  postal_code: string | null;
  /** The zone's delivery charge when it was sent, in cents; none unless for delivery. */
  delivery_fee: number | null;
  /** What it orders, in the order sent. */
  lines: WaitingLineOut[];
  /** What the customer pays for it, VAT and delivery charge included, in cents. */
  total: number;
  /** When it was sent. */
  created_at: string;
}

export interface WaitingOrderPage {
  /** The orders of this page, oldest first. */
  rows: WaitingOrderOut[];
  /** How many orders are waiting, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The orders skipped before this page. */
  offset: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Adds a delivery zone: its name, the postal codes it delivers to, its minimum order and its delivery charge. A postal code is in one zone at most; the minimum (0, none) is what the dishes must add up to, and the charge (0, free) is what delivering costs. */
    'online_order.delivery_zone.create': { input: DeliveryZoneIn; output: DeliveryZoneOut };
    /** Deletes a delivery zone: nobody can order delivery to its postal codes any more, and another zone may then take them. */
    'online_order.delivery_zone.delete': { input: DeliveryZoneRefIn; output: DeliveryZoneDeletedOut };
    /** Lists the delivery zones by name: the postal codes of each one, its minimum order and its delivery charge. */
    'online_order.delivery_zone.list': { input: DeliveryZoneListIn; output: DeliveryZonePage };
    /** Changes a delivery zone: its name, its postal codes, its minimum order or its delivery charge. Only what is sent changes, and the postal codes sent replace all the ones it has. Orders already waiting keep the delivery charge they were sent with. */
    'online_order.delivery_zone.update': { input: DeliveryZonePatchIn; output: DeliveryZoneOut };
    /** Accepts an online order that waits for the staff and sends its dishes to the kitchen. One a table's customer sent from their phone goes on the table's check; one ordered ahead for pickup or delivery opens a check of its own in the customer's name, with the delivery charge if it is delivered. */
    'online_order.order.accept': { input: OrderRefIn; output: OrderDecidedOut };
    /** How many orders ahead, for pickup or delivery, still wait for the staff to accept or reject them. What the tables send from their phones is not counted. */
    'online_order.order.count_pending': { input: Record<string, never>; output: WaitingCountOut };
    /** Lists the online orders that still wait for the staff to accept or reject them, oldest first, with the dishes and the total of each. One sent from a table names it; one ordered ahead says who ordered it, their phone and when it is picked up or delivered. One already decided is not here: an accepted order is a check in Sales. */
    'online_order.order.list': { input: OrderListIn; output: WaitingOrderPage };
    /** Rejects an online order that waits for the staff: nothing of it goes into a check nor to the kitchen. It is for one a table's customer sent from their phone or one ordered ahead for pickup or delivery. It cannot be undone. */
    'online_order.order.reject': { input: OrderRefIn; output: OrderDecidedOut };
    /** The QR of the page where customers order ahead for pickup, as an image file: PNG to print or SVG to scale. A table's own QR is in online_order.qr_code.pdf. */
    'online_order.pickup.qr': { input: BaseQrFileIn; output: BaseQrOut };
    /** A table's order its phone sent, while nobody of the staff has decided it: whoever comes second is told it is decided. */
    'online_order.public.cancel': { input: PublicCancelIn; output: PublicCancelledOut };
    'online_order.public.check': { input: TableCheckIn; output: TableCheckOut };
    'online_order.public.menu': { input: PublicCodeIn; output: PublicMenuOut };
    'online_order.public.options': { input: PublicOptionsIn; output: PublicOptionsOut };
    'online_order.public.orders': { input: PublicOrdersIn; output: PublicOrdersOut };
    'online_order.public.pay': { input: TablePayIn; output: TablePayOut };
    'online_order.public.payment': { input: TablePaymentIn; output: TablePaymentOut };
    'online_order.public.quote': { input: PublicQuoteIn; output: PublicQuoteOut };
    'online_order.public.send': { input: PublicSendIn; output: PublicSentOut };
    /** Lists the tables with the QR of each one: its code, the address of the table's ordering page and when it was generated. The tables go in the floor plan's order with their zone; one whose QR was never generated has no code yet. */
    'online_order.qr_code.list': { input: TableCodeListIn; output: TableCodePage };
    /** One A4 PDF file with the QR card of each table, to print and cut out. A card says what scanning does and carries the table's QR, its number and its zone, in the floor plan's order. It takes the tables given by id or every table; one without a QR yet has no card. */
    'online_order.qr_code.pdf': { input: TableQrCardsIn; output: BaseQrCardsFileOut };
    /** Prints a table's QR card on the business's receipt printer, as a ticket: what scanning does, the QR, the table and its zone. Without a QR yet, or with nowhere to send it (Printing turned off, no receipt printer), it fails with the reason and nothing comes out. waits_for_device tells whether it waits in the queue for a device to print it. */
    'online_order.qr_code.print': { input: QrTableRefIn; output: QrPrintOut };
    /** Gives a table a new QR, its first one or one that replaces the QR it has. The QR printed before stops working, so the new card has to be printed and put on the table. It cannot be undone. */
    'online_order.qr_code.regenerate': { input: QrTableRefIn; output: TableCodeOut };
    /** The settings of Online orders: how the tables' orders come in and whether customers may order ahead. They say whether what a table chooses from its QR goes straight onto its check, whether tables order only within the opening hours, and whether pickup and delivery are taken, with the pickup address. */
    'online_order.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the settings of Online orders, such as turning pickup or delivery on, or letting a table's order go straight to the kitchen. Only what is sent changes. */
    'online_order.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
