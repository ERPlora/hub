// Types of Online orders' operations for the SDK (`useLive`, `useCommand`), from apps/online_order/schemas/. Written by
// hand: nothing generates them from `/api/openapi.json`. Keep them in step with schemas/ and with
// `frontend/generated/operations.json`. A table is said as Tables says it (`TableRefIn`).
import type { TableRefIn } from '../../../frontend/generated/operation-types/table';
import type { MeasureOut } from './operations/measures';

export interface TableCodeListIn {
  limit?: number;
  offset?: number;
}

/** A table, in the floor plan's order, with the code its QR carries: none until its QR is generated the first time. */
export interface TableCodeOut {
  table_id: string;
  /** Its number with its zone, as the floor plan names it: «5 (Terrace)». */
  table: string;
  number: string;
  zone_name: string | null;
  code: string | null;
  /** The address of the table's page, which its QR opens. */
  url: string | null;
  issued_at: string | null;
}

export interface TableCodePage {
  rows: TableCodeOut[];
  total: number;
  limit: number;
  offset: number;
}

/** The table's page names its table by the code its QR carries; none on the page to order ahead for pickup. */
export interface PublicCodeIn {
  code?: string;
}

export interface PublicOptionsIn extends PublicCodeIn {
  product_id: string;
}

/** A dish of the menu, a product of Inventory; prices in the currency's minor unit. */
export interface MenuItemOut extends MeasureOut {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Where its photo is served; empty: it has none. */
  image_url: string;
  allergens: string[];
}

export interface MenuGroupOut {
  /** The category's name; empty for the dishes in none. */
  name: string;
  items: MenuItemOut[];
}

/** One of the things a customer picks: an option of a dish or a dish of a set menu's course. */
export interface ChoiceOut {
  /** What the order names when it is picked. */
  id: string;
  name: string;
  price_delta: number;
  allergens: string[];
}

/** A dish of a set menu's course, with its product: the one whose options it asks. */
export interface MenuChoiceOut extends ChoiceOut {
  product_id: string;
}

export interface MenuCourseOut {
  id: string;
  name: string;
  min_choices: number;
  max_choices: number;
  allow_repeat: boolean;
  choices: MenuChoiceOut[];
}

export interface MenuComboOut {
  id: string;
  name: string;
  price: number;
  image_url: string;
  courses: MenuCourseOut[];
}

/** Where ordering ahead delivers: a zone's postal codes, minimum (of the dishes) and charge, without its name. */
export interface MenuZoneOut {
  postal_codes: string[];
  min_order: number;
  delivery_fee: number;
}

export interface PublicMenuOut {
  business_name: string;
  /** None on the page to order ahead. */
  table_number: string | null;
  zone_name: string | null;
  /** False outside the opening hours when the business takes orders only within them. */
  ordering_open: boolean;
  /** Pickup turned off; with delivery off too, only the business's name comes. */
  pickup_off: boolean;
  /** Delivery turned off or without zones. */
  delivery_off: boolean;
  /** Empty while delivery is off, and on a table's page. */
  delivery_zones: MenuZoneOut[];
  groups: MenuGroupOut[];
  combos: MenuComboOut[];
}

export interface OptionGroupOut {
  id: string;
  name: string;
  min_choices: number;
  /** 0 = no ceiling. */
  max_choices: number;
  allow_repeat: boolean;
  options: ChoiceOut[];
}

export interface PublicOptionsOut {
  product_id: string;
  groups: OptionGroupOut[];
}

/** A dish with its options, or a set menu with its dishes, by their ids: never a price, which is the server's. */
export interface SendLineIn {
  product_id?: string;
  option_ids?: string[];
  combo_id?: string;
  choices?: { option_id: string; quantity: number; option_ids?: string[] }[];
  quantity: number;
  notes: string;
}

/** Who orders ahead for pickup, and when they come today (`HH:MM`, on the business's clock). */
export interface PickupIn {
  name: string;
  phone: string;
  time: string;
}

/** Who orders delivery, where it goes (its postal code chooses the zone), and when it is delivered today. */
export interface DeliveryIn extends PickupIn {
  address: string;
  postal_code: string;
}

/** A table's code, or without one the pickup or the delivery details. */
export interface PublicSendIn extends PublicCodeIn {
  lines: SendLineIn[];
  pickup?: PickupIn;
  delivery?: DeliveryIn;
}

export interface PublicSentOut {
  id: string;
  /** `accepted`: it went into the table's open check; `pending`: it waits for the staff to accept it. */
  status: string;
  total: number;
}

/** The orders a phone sent from its table's page, by the ids the send answered. */
export interface PublicOrdersIn extends PublicCodeIn {
  ids: string[];
}

/** An order the phone sent, as its customer sees it: never who decided it. */
export interface PublicOrderOut {
  id: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  channel: 'dine_in' | 'takeaway' | 'delivery';
  /** When it is picked up or delivered, the business's `HH:MM`; none for a table's. */
  time: string | null;
  lines: WaitingLineOut[];
  total: number;
  created_at: string;
}

/** Those of the ids that are the code's table's, or ordered ahead without one, newest first. */
export interface PublicOrdersOut {
  orders: PublicOrderOut[];
}

export interface OrderListIn {
  limit?: number;
  offset?: number;
}

export interface OrderRefIn {
  id: string;
}

export interface WaitingLineOut {
  name: string;
  /** In `unit`: whole portions («2.000») of a dish or a set menu, or a measure («0.532» kg). */
  quantity: string;
  unit: string;
  /** Its options, or the set menu's dishes («2× Lentils» when picked twice). */
  picks: string[];
  notes: string;
}

/** An order a table sent that waits for the staff; its table is none once deleted. */
export interface WaitingOrderOut {
  id: string;
  /** `takeaway` and `delivery`: ordered ahead, with no table. */
  channel: 'dine_in' | 'takeaway' | 'delivery';
  table_id: string | null;
  table: string | null;
  number: string | null;
  zone_name: string | null;
  /** Who ordered it ahead, from their card in Customers; none for a table's. */
  customer_name: string | null;
  customer_phone: string | null;
  pickup_at: string | null;
  /** Where a delivery goes and its charge, in the total; none unless for delivery. */
  address: string | null;
  postal_code: string | null;
  delivery_fee: number | null;
  lines: WaitingLineOut[];
  total: number;
  created_at: string;
}

export interface WaitingOrderPage {
  rows: WaitingOrderOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface OrderDecidedOut {
  id: string;
  status: 'accepted' | 'rejected';
  /** The check it went into, in Sales; none when rejected. */
  sale_order_id: string | null;
}

/** «Accept orders automatically», «Order only within opening hours» and «Orders ahead for pickup», with the pickup
 *  address and whether the week of Schedules is the business's own. */
export interface SettingsOut {
  auto_accept: boolean;
  only_when_open: boolean;
  pickup_orders: boolean;
  delivery_orders: boolean;
  /** `/p/<slug>/order` on the business's public address: no table's code, and it never changes. */
  pickup_url: string;
  hours_confirmed: boolean;
}

export type SettingsIn = Partial<
  Pick<SettingsOut, 'auto_accept' | 'only_when_open' | 'pickup_orders' | 'delivery_orders'>
>;

/** A delivery zone: its postal codes (without spaces, in capitals, in order), its minimum order and its delivery fee,
 * both in the currency's minor unit (0: no minimum, free delivery). A postal code is in one zone at most. */
export interface DeliveryZoneOut {
  id: string;
  name: string;
  postal_codes: string[];
  min_order: number;
  delivery_fee: number;
}

export type DeliveryZoneListIn = TableCodeListIn;

export interface DeliveryZonePage {
  rows: DeliveryZoneOut[];
  total: number;
  limit: number;
  offset: number;
}

export type DeliveryZoneIn = Omit<DeliveryZoneOut, 'id' | 'min_order' | 'delivery_fee'> &
  Partial<Pick<DeliveryZoneOut, 'min_order' | 'delivery_fee'>>;
export type DeliveryZonePatchIn = { id: string } & Partial<Omit<DeliveryZoneOut, 'id'>>;

declare module '@erplora/ui/sdk' {
  interface Operations {
    'online_order.qr_code.list': { input: TableCodeListIn; output: TableCodePage };
    'online_order.qr_code.regenerate': { input: TableRefIn; output: TableCodeOut };
    'online_order.public.menu': { input: PublicCodeIn; output: PublicMenuOut };
    'online_order.public.options': { input: PublicOptionsIn; output: PublicOptionsOut };
    'online_order.public.send': { input: PublicSendIn; output: PublicSentOut };
    'online_order.public.orders': { input: PublicOrdersIn; output: PublicOrdersOut };
    'online_order.order.list': { input: OrderListIn; output: WaitingOrderPage };
    'online_order.order.count_pending': { input: Record<string, never>; output: { count: number } };
    'online_order.order.accept': { input: OrderRefIn; output: OrderDecidedOut };
    'online_order.order.reject': { input: OrderRefIn; output: OrderDecidedOut };
    'online_order.settings.get': { input: Record<string, never>; output: SettingsOut };
    'online_order.settings.update': { input: SettingsIn; output: SettingsOut };
    'online_order.delivery_zone.list': { input: DeliveryZoneListIn; output: DeliveryZonePage };
    'online_order.delivery_zone.create': { input: DeliveryZoneIn; output: DeliveryZoneOut };
    'online_order.delivery_zone.update': { input: DeliveryZonePatchIn; output: DeliveryZoneOut };
    'online_order.delivery_zone.delete': { input: { id: string }; output: { id: string } };
  }
}
