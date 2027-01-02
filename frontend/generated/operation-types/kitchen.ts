// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AllDayIn {
  /** Only one station: its id or its name («grill»), or «none» for the dishes with no station. Without it, every station (the pass). */
  station?: string | null;
}

export interface AllDayOut {
  /** What is left to cook, most first. */
  rows: AllDayRowOut[];
}

export interface AllDayRowOut {
  /** The id of its product in Inventory, if it is one. */
  product_id: string | null;
  /** The dish. */
  name: string;
  /** Its unit. */
  unit: string;
  /** Its station's id; none = «No station». */
  station_id: string | null;
  /** The station's name. */
  station_name: string;
  /** How many are left to cook. */
  quantity: string;
}

export interface BoardIn {
  /** Only one station: its id or its name («grill»), or «none» for the dishes with no station. Without it, every station (the pass). */
  station?: string | null;
}

export interface BoardOut {
  /** The tickets being cooked: rush, then VIP, then the rest, oldest first. */
  cooking: TicketOut[];
  /** The tickets waiting at the pass, oldest first. */
  ready: TicketOut[];
  /** How many tickets are being cooked, shown or not. */
  cooking_count: number;
  /** How many tickets wait at the pass, shown or not. */
  ready_count: number;
  /** The stations the dishes on the board go to, and the one asked for. */
  stations: StationChipOut[];
  /** More tickets are on the line than fit in the answer: each list holds the first ones, its count all of them. */
  truncated: boolean;
}

export interface ByOrderIn {
  /** The id of the check of Sales. */
  order_id: string;
}

export interface CatalogEntry {
  /** The category's or the product's id in Inventory. */
  id: string;
  /** Its name. */
  name: string;
  /** The id of the station it goes to today; none: no station of its own. */
  station_id: string | null;
  /** That station's name. */
  station_name: string | null;
}

export interface CatalogProduct {
  /** The category's or the product's id in Inventory. */
  id: string;
  /** Its name. */
  name: string;
  /** The id of the station it goes to today; none: no station of its own. */
  station_id: string | null;
  /** That station's name. */
  station_name: string | null;
  /** Its SKU: two products may share a name, never a SKU. */
  sku: string;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface ItemBumpIn {
  /** The kitchen ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** The dishes, by the ids their ticket gives them; empty: every dish of the ticket in the station's scope. */
  item_ids?: string[];
  /** Only one station: its id or its name («grill»), or «none» for the dishes with no station. Without it, every station (the pass). */
  station?: string | null;
}

export interface ItemOut {
  /** The dish's id (for a round of a check, the id of its line of Sales; for a dish of a menu, one derived from it). */
  id: string;
  /** Its place in the ticket. */
  position: number;
  /** The id of its product in Inventory, if it is one. */
  product_id: string | null;
  /** What to cook. */
  name: string;
  /** How many. */
  quantity: string;
  /** Unit of the quantity. */
  unit: string;
  /** The waiter's note. */
  notes: string;
  /** The options chosen in the till, by the names the cook reads, in the order chosen. */
  modifiers: string[];
  /** The header of the menu it is a dish of (its kitchen name, else its name); empty if none. */
  menu_name: string;
  /** The menu's line of the check: the dishes of one menu share it; none out of a menu. */
  menu_line_id: string | null;
  /** The station it went to; none = «No station». */
  station_id: string | null;
  /** The station's name (the live one; the frozen one if it is gone). */
  station_name: string;
  /** The station's colour (#RRGGBB); empty with no station. */
  station_color: string;
  /** both, display (screen only) or printer (paper only). */
  destination: 'both' | 'display' | 'printer';
  /** The printer function it prints on: kitchen or bar. */
  printer_usage: 'kitchen' | 'bar';
  /** pending (not started), preparing (being cooked), ready (done), served (out of the pass), cancelled (its ticket was cancelled) or voided (the till took it off the check). */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled' | 'voided';
  /** Why the till voided it. */
  void_reason: string;
  /** When it was marked ready (ISO 8601, in UTC). */
  ready_at: string | null;
  /** The customer's allergy: the allergens, by their codes and in the order of the list, the person it is for must not eat; none if no allergy was marked. */
  allergy: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The allergens of the customer's allergy the dish contains, in the order of the list; none if it contains none of them or there is no allergy. */
  allergy_in_dish: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
}

export interface ItemRecallIn {
  /** The kitchen ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** The dishes, by the ids their ticket gives them; empty: every dish of the ticket in the station's scope. */
  item_ids?: string[];
  /** Only one station: its id or its name («grill»), or «none» for the dishes with no station. Without it, every station (the pass). */
  station?: string | null;
}

export interface LogListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the ticket's number or of the notes. */
  search?: string | null;
  /** Only this action. */
  action?: 'received' | 'created' | 'started' | 'ready' | 'item_ready' | 'item_recalled' | 'item_voided' | 'served' | 'recalled' | 'cancelled' | 'rushed' | 'unrushed' | 'reprinted' | 'deleted' | null;
  /** Only the history of this kitchen ticket, by its id. */
  ticket_id?: string | null;
  /** From this day (YYYY-MM-DD, in the business's time zone), included. */
  date_from?: string | null;
  /** Up to this day (YYYY-MM-DD, in the business's time zone), included. */
  date_to?: string | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'created_at' | '-created_at' | 'action' | '-action';
}

export interface LogOut {
  /** The entry's id. */
  id: string;
  /** What happened. */
  action: 'received' | 'created' | 'started' | 'ready' | 'item_ready' | 'item_recalled' | 'item_voided' | 'served' | 'recalled' | 'cancelled' | 'rushed' | 'unrushed' | 'reprinted' | 'deleted';
  /** The kitchen ticket's id. */
  ticket_id: string;
  /** The ticket's number. */
  ticket_number: string;
  /** The dish, for an action on one dish. */
  item_name: string;
  /** The station of that dish. */
  station_name: string;
  /** Who did it: a person's name, an API key's or the platform's own mark (empty: the kitchen by itself). */
  actor: string;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  /** Who did it, in the reader's words: the person's or the key's name, or «System». */
  who: string;
  /** Its notes (a reason). */
  notes: string;
  /** When it happened (ISO 8601, in UTC). */
  created_at: string;
}

export interface ManualItemIn {
  /** The id of a product of the catalogue (Inventory). */
  product_id?: string | null;
  /** A product of the catalogue by its name. */
  product?: string | null;
  /** What to cook, when it is not a product of the catalogue. */
  name?: string;
  /** How many (up to three decimals). */
  quantity?: number | string;
  /** A note for the cook. */
  notes?: string;
}

export interface NoticeOut {
  /** The ticket's id, the same before and after the relay saves it. */
  id: string;
  /** When the ticket was received (ISO 8601, in UTC). */
  at: string;
  /** The ticket's number, YYYYMMDD-NNNN. */
  number: string;
  /** Where the ticket goes; empty when it has no label. */
  label: string;
  /** The dishes, separated by commas. */
  dish_names: string;
  /** Who attends the check; empty when nobody is named. */
  waiter: string;
}

export interface NoticesIn {
  /** Only tickets received from this instant on (ISO 8601 with its UTC offset); empty = the last 24 hours. */
  since?: string | null;
  /** How many notices, the newest first (1 to 50). */
  limit?: number;
}

export interface NoticesOut {
  /** The new tickets, the newest first. */
  rows: NoticeOut[];
}

export interface Page_LogOut_ {
  /** The rows of this page. */
  rows: LogOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_RouteOut_ {
  /** The rows of this page. */
  rows: RouteOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_StationOut_ {
  /** The rows of this page. */
  rows: StationOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_TicketRowOut_ {
  /** The rows of this page. */
  rows: TicketRowOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface RouteOut {
  /** What is routed: a product or a category of Inventory. */
  kind: 'product' | 'category';
  /** The product's or the category's id in Inventory. */
  target_id: string;
  /** Its name. */
  target_name: string;
  /** The id of the station it goes to. */
  station_id: string;
  /** The station's name. */
  station_name: string;
}

export interface RoutingCatalogOut {
  /** Every live category of Inventory, A to Z. */
  categories: CatalogEntry[];
  /** Every live product of Inventory, A to Z. */
  products: CatalogProduct[];
}

export interface RoutingClearIn {
  /** The id of a product of Inventory. */
  product_id?: string | null;
  /** A product of Inventory by its name. */
  product?: string | null;
  /** The id of a category of Inventory. */
  category_id?: string | null;
  /** A category of Inventory by its name. */
  category?: string | null;
}

export interface RoutingListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only one station: its id or its name («grill»), or «none» for the dishes with no station. Without it, every station (the pass). */
  station?: string | null;
  /** Part of the product's or the category's name. */
  search?: string | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'kind' | '-kind' | 'target_name' | '-target_name' | 'station_name' | '-station_name';
}

export interface RoutingReplaceIn {
  /** The station's id. */
  station_id?: string | null;
  /** The station by its name. */
  station?: string | null;
  /** The ids of every category of Inventory that goes to it, in full: one not listed stops going to it. */
  category_ids: string[];
  /** The ids of every product of Inventory that goes to it whatever its category, in full: one not listed stops going to it. */
  product_ids: string[];
}

export interface RoutingSetIn {
  /** The id of a product of Inventory. */
  product_id?: string | null;
  /** A product of Inventory by its name. */
  product?: string | null;
  /** The id of a category of Inventory. */
  category_id?: string | null;
  /** A category of Inventory by its name. */
  category?: string | null;
  /** The id of the station it goes to. */
  station_id?: string | null;
  /** The station by its name. */
  station?: string | null;
}

export interface SettingsOut {
  /** The card shows its clock. */
  show_timer: boolean;
  /** The card turns amber after these minutes. */
  warning_minutes: number;
  /** The card turns red after these minutes. */
  critical_minutes: number;
  /** The card's border follows the clock (green, amber, red). */
  color_coding: boolean;
  /** The display rings when a ticket arrives or is rushed. */
  sound_enabled: boolean;
  /** Volume, 0 to 100. */
  sound_volume: number;
  /** The tone it rings with: chime, bell or buzzer. */
  sound_tone: 'chime' | 'bell' | 'buzzer';
  /** Prints the pass when a ticket is ready. */
  print_pass: boolean;
  /** False: the kitchen cooks from paper and charging serves the rounds. */
  works_from_screen: boolean;
  /** The type a ticket made by hand starts with: dine_in, takeaway or delivery. */
  default_order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** The business's time zone, an IANA name (dates of the History, the ticket's day). */
  timezone: string;
}

export interface SettingsPatchIn {
  /** The card shows its clock. */
  show_timer?: boolean | null;
  /** Amber after these minutes (1 to 120). */
  warning_minutes?: number | null;
  /** Red after these minutes (1 to 120), after the amber. */
  critical_minutes?: number | null;
  /** The card's border follows the clock. */
  color_coding?: boolean | null;
  /** Ring when a ticket arrives or is rushed. */
  sound_enabled?: boolean | null;
  /** Volume, 0 to 100. */
  sound_volume?: number | null;
  /** The tone it rings with: chime, bell or buzzer. */
  sound_tone?: 'chime' | 'bell' | 'buzzer' | null;
  /** Print the pass when a ticket is ready. */
  print_pass?: boolean | null;
  /** False if nobody marks anything on the screen. */
  works_from_screen?: boolean | null;
  /** The type a ticket made by hand starts with: dine_in, takeaway or delivery. */
  default_order_type?: 'dine_in' | 'takeaway' | 'delivery' | null;
}

export interface StationChipOut {
  /** The station's id; none = «No station». */
  id: string | null;
  /** Its name. */
  name: string;
  /** Its colour (#RRGGBB); empty with no station. */
  color: string;
}

export interface StationIn {
  /** Its name (Grill). */
  name: string;
  /** Its colour, #RRGGBB. */
  color?: string;
  /** both (screen and paper), display (screen only) or printer (paper only). */
  destination?: 'both' | 'display' | 'printer';
  /** The printer function: kitchen or bar. */
  printer_usage?: 'kitchen' | 'bar';
  /** One of the business's printers, by its name as Printing lists it; empty: the active printer of its function. */
  printer_name?: string;
  /** Its place in the lists. */
  sort_order?: number;
  /** Switched on: it gets only the products and categories routed to it. */
  is_active?: boolean;
}

export interface StationListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the name. */
  search?: string | null;
  /** Only active (true) or inactive (false) stations. */
  is_active?: boolean | null;
  /** Order: a field, «-» first for descending. */
  sort?: 'sort_order' | '-sort_order' | 'name' | '-name' | 'in_progress' | '-in_progress';
}

export interface StationOut {
  /** The station's id. */
  id: string;
  /** Its name. */
  name: string;
  /** Its colour, #RRGGBB. */
  color: string;
  /** both, display (screen only) or printer (paper only). */
  destination: 'both' | 'display' | 'printer';
  /** kitchen or bar: the printer function. */
  printer_usage: 'kitchen' | 'bar';
  /** A given printer by its name; empty: the function's. */
  printer_name: string;
  /** Its place. */
  sort_order: number;
  /** Switched on: it gets only the products and categories routed to it. */
  is_active: boolean;
  /** Its dishes still to cook. */
  in_progress: number;
  /** How many products and categories go to it. */
  routes: number;
  /** The categories that go to it, by their name, A to Z. */
  category_names: string[];
  /** How many products go to it whatever their category. */
  product_count: number;
}

export interface StationPatchIn {
  /** The kitchen station's id. */
  station_id?: string | null;
  /** The station's name («grill»), when its id is not known. */
  station?: string | null;
  /** Its new name. */
  name?: string | null;
  /** Its colour, #RRGGBB. */
  color?: string | null;
  /** both (screen and paper), display (screen only) or printer (paper only). */
  destination?: 'both' | 'display' | 'printer' | null;
  /** The printer function: kitchen or bar. */
  printer_usage?: 'kitchen' | 'bar' | null;
  /** One of the business's printers, by its name as Printing lists it; empty: the active printer of its function. */
  printer_name?: string | null;
  /** Its place. */
  sort_order?: number | null;
  /** Switched on: it gets only the products and categories routed to it. */
  is_active?: boolean | null;
}

export interface StationPrintersIn {
  /** A printer to check by its name: refused when the business has no such printer to offer. */
  printer_name?: string | null;
}

export interface StationPrintersOut {
  /** The printers a station may name: the active ones of Printing that print receipt paper, A to Z. None while Printing is off. */
  names: string[];
}

export interface StationRefIn {
  /** The kitchen station's id. */
  station_id?: string | null;
  /** The station's name («grill»), when its id is not known. */
  station?: string | null;
}

export interface TicketCancelIn {
  /** The kitchen ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** Why it is cancelled (it shows in the History). */
  reason?: string;
}

export interface TicketCreateIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** dine_in, takeaway or delivery; none: the settings' default. */
  order_type?: 'dine_in' | 'takeaway' | 'delivery' | null;
  /** Where it goes (Staff, Table 4). */
  label?: string;
  /** Notes for the whole ticket. */
  notes?: string;
  /** Its dishes (at least one). */
  items: ManualItemIn[];
}

export interface TicketListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the number or of the label. */
  search?: string | null;
  /** Only tickets of this status: pending, preparing, ready (at the pass), served or cancelled. */
  status?: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled' | null;
  /** Only tickets of this type: dine_in, takeaway or delivery. */
  order_type?: 'dine_in' | 'takeaway' | 'delivery' | null;
  /** Only tickets of this priority: normal, rush or vip. */
  priority?: 'normal' | 'rush' | 'vip' | null;
  /** Order: a field, «-» first for descending. */
  sort?: 'received_at' | '-received_at' | 'number' | '-number' | 'status' | '-status' | 'total' | '-total';
}

export interface TicketOut {
  /** The ticket's id. */
  id: string;
  /** Its number, YYYYMMDD-NNNN (the business day). */
  number: string;
  /** The last four digits, as the card shows them (#0012). */
  short_number: string;
  /** Where it goes (Table 4); empty: its type says it. */
  label: string;
  /** How the board heads its card: where it goes, or else its type, and its short number (Table 4 · #0012). */
  heading: string;
  /** dine_in (eat in), takeaway or delivery. */
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** normal; rush (urgent: first on the board); or vip (sent as VIP by the till: after the rush ones, and a rush does not change it). */
  priority: 'normal' | 'rush' | 'vip';
  /** pending (received, not started), preparing (being cooked), ready (waiting at the pass), served (out of the pass) or cancelled. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
  /** The round of its check (1 the first). */
  round_no: number;
  /** Who sent it; empty when nobody of the staff did (an online order's round). */
  waiter: string;
  /** Its check is an online order's: the card and the paper say «Online order». */
  online: boolean;
  /** Notes of the whole ticket. */
  notes: string;
  /** The id of the check of Sales it came from; none for one made by hand. */
  order_id: string | null;
  /** When it was sent (ISO 8601, in UTC); the card's clock counts from here. */
  received_at: string;
  /** When the kitchen started it (ISO 8601, in UTC). */
  started_at: string | null;
  /** When it was ready (ISO 8601, in UTC). */
  ready_at: string | null;
  /** When it was served (ISO 8601, in UTC). */
  served_at: string | null;
  /** When it was cancelled (ISO 8601, in UTC). */
  cancelled_at: string | null;
  /** How many times it was rushed. */
  rush_count: number;
  /** Informative total of its dishes in cents of the business's currency, at the till's prices (with or without VAT, as the business enters them); the kitchen never charges. */
  total: number;
  /** False for a round of Sales the kitchen shows but has not saved yet. */
  saved: boolean;
  /** Its dishes, in order. */
  items: ItemOut[];
  /** After an action that asked for paper: why Printing refused it; none when it did not. */
  print_error: string | null;
}

export interface TicketRefIn {
  /** The kitchen ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
}

export interface TicketReprintOut {
  /** The ticket's id. */
  id: string;
  /** Its number, YYYYMMDD-NNNN (the business day). */
  number: string;
  /** The last four digits, as the card shows them (#0012). */
  short_number: string;
  /** Where it goes (Table 4); empty: its type says it. */
  label: string;
  /** How the board heads its card: where it goes, or else its type, and its short number (Table 4 · #0012). */
  heading: string;
  /** dine_in (eat in), takeaway or delivery. */
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** normal; rush (urgent: first on the board); or vip (sent as VIP by the till: after the rush ones, and a rush does not change it). */
  priority: 'normal' | 'rush' | 'vip';
  /** pending (received, not started), preparing (being cooked), ready (waiting at the pass), served (out of the pass) or cancelled. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
  /** The round of its check (1 the first). */
  round_no: number;
  /** Who sent it; empty when nobody of the staff did (an online order's round). */
  waiter: string;
  /** Its check is an online order's: the card and the paper say «Online order». */
  online: boolean;
  /** Notes of the whole ticket. */
  notes: string;
  /** The id of the check of Sales it came from; none for one made by hand. */
  order_id: string | null;
  /** When it was sent (ISO 8601, in UTC); the card's clock counts from here. */
  received_at: string;
  /** When the kitchen started it (ISO 8601, in UTC). */
  started_at: string | null;
  /** When it was ready (ISO 8601, in UTC). */
  ready_at: string | null;
  /** When it was served (ISO 8601, in UTC). */
  served_at: string | null;
  /** When it was cancelled (ISO 8601, in UTC). */
  cancelled_at: string | null;
  /** How many times it was rushed. */
  rush_count: number;
  /** Informative total of its dishes in cents of the business's currency, at the till's prices (with or without VAT, as the business enters them); the kitchen never charges. */
  total: number;
  /** False for a round of Sales the kitchen shows but has not saved yet. */
  saved: boolean;
  /** Its dishes, in order. */
  items: ItemOut[];
  /** After an action that asked for paper: why Printing refused it; none when it did not. */
  print_error: string | null;
  /** The printer whose copy waits for a device, when one waits; else the printers it went to, comma separated. */
  printer: string;
  /** True: a copy is queued but nothing has come out yet, as no device that prints its printer is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

export interface TicketRowOut {
  /** The ticket's id. */
  id: string;
  /** Its number, YYYYMMDD-NNNN. */
  number: string;
  /** Its last four digits. */
  short_number: string;
  /** Where it goes. */
  label: string;
  /** dine_in (eat in), takeaway or delivery. */
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** normal, rush (urgent) or vip. */
  priority: 'normal' | 'rush' | 'vip';
  /** pending (received, not started), preparing (being cooked), ready (waiting at the pass), served (out of the pass) or cancelled. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
  /** The round of its check. */
  round_no: number;
  /** How many dishes still count (not voided nor cancelled). */
  items_count: number;
  /** Informative total in cents of the business's currency, at the till's prices. */
  total: number;
  /** When it was sent (ISO 8601, in UTC). */
  received_at: string;
  /** When the kitchen started it (ISO 8601, in UTC). */
  started_at: string | null;
  /** When it was ready (ISO 8601, in UTC). */
  ready_at: string | null;
  /** When it was served (ISO 8601, in UTC). */
  served_at: string | null;
  /** The id of the check of Sales it came from; none for one made by hand. */
  order_id: string | null;
  /** False for a round the kitchen has not saved yet. */
  saved: boolean;
}

export interface TicketRushIn {
  /** The kitchen ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** True rushes it; false takes the rush away. */
  rush?: boolean;
}

export interface TicketSendIn {
  /** The id of the open check of Sales whose pending lines go to the kitchen. */
  order_id: string;
  /** What the kitchen reads as the check's name (Table 4); empty: the check's title. */
  label?: string;
  /** dine_in (eat in), takeaway or delivery. */
  channel?: 'dine_in' | 'takeaway' | 'delivery';
  /** normal, or rush to send it urgent. */
  priority?: 'normal' | 'rush';
  /** Who attends the check as the till names it («Atiende»); empty: who sends it. */
  waiter?: string;
}

export interface TicketsOut {
  /** The tickets of the check, the newest round first. */
  tickets: TicketOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Marks dishes of a kitchen ticket ready: some by their ids, or every dish of the ticket on one station. The first one starts the ticket, and with nothing left to do the ticket goes to the pass; a dish already ready stays as it is. */
    'kitchen.item.bump': { input: ItemBumpIn; output: TicketOut };
    /** Brings back dishes marked ready by mistake: some by their ids, or every dish of the ticket on one station. A ticket at the pass goes back to preparing; a dish still to do stays as it is. */
    'kitchen.item.recall': { input: ItemRecallIn; output: TicketOut };
    /** Lists the kitchen's history, newest first: what happened to each ticket and dish, who did it and when. It searches the ticket's number or the notes and filters by action, by ticket and by days. */
    'kitchen.log.list': { input: LogListIn; output: Page_LogOut_ };
    /** Returns every live category and product of Inventory, A to Z, each with the station it goes to today: what a station's routing can choose from. */
    'kitchen.routing.catalog': { input: Record<string, never>; output: RoutingCatalogOut };
    /** Takes away the station of one product or one category: from then on it goes by its category, or to no station. */
    'kitchen.routing.clear': { input: RoutingClearIn; output: RouteOut };
    /** Lists which products and categories go to which station, for every station or one, searching by the product's or the category's name. */
    'kitchen.routing.list': { input: RoutingListIn; output: Page_RouteOut_ };
    /** Sets everything a station receives at once: exactly the categories and products listed go to it. What it had and is not listed stops going to it (it goes by its category, or to no station), and what went to another station moves to it. Both lists go in full, by the ids Inventory gives them. Only the rounds sent from now on follow it. A station switched off takes nothing new. */
    'kitchen.routing.replace': { input: RoutingReplaceIn; output: StationOut };
    /** Sends one product or one category of the catalogue to a station, replacing where it went before. Only the rounds sent from then on follow it; a station switched off is refused. */
    'kitchen.routing.set': { input: RoutingSetIn; output: RouteOut };
    /** Returns the kitchen display settings: the clock and its amber and red minutes, the sound, the pass on paper, working from the screen and the default type. */
    'kitchen.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the kitchen display settings, only the fields sent: the clock and its amber and red minutes, the sound, the pass on paper and the default type. It also sets whether the kitchen works from the screen or from paper. */
    'kitchen.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    /** Creates a kitchen station (grill, bar, desserts) with its colour, whether it goes to the screen, to paper or both, and its printer. The kitchen or bar function prints it on the active printer of that function; printer_name only for one of the business's printers, by its name as Printing lists it. A new station gets nothing until products or categories are routed to it (kitchen.routing.replace): whatever has no route goes to no station. */
    'kitchen.station.create': { input: StationIn; output: StationOut };
    /** Deletes a kitchen station: it leaves the lists, and the tickets already sent keep its name. Refused while products or categories are routed to it or it has dishes to cook. */
    'kitchen.station.delete': { input: StationRefIn; output: DeletedOut };
    /** Returns one kitchen station by its id or its name, with its destination, printer, dishes in progress and what is routed to it. */
    'kitchen.station.get': { input: StationRefIn; output: StationOut };
    /** Lists the kitchen stations (grill, bar…) with their destination, printer, dishes in progress and what is routed to them, searching by name. */
    'kitchen.station.list': { input: StationListIn; output: Page_StationOut_ };
    /** Lists the printers a kitchen station can name: the active receipt printers of Printing, A to Z. Given a printer's name, it refuses one the business does not have; while Printing is off the list is empty and any name is kept. */
    'kitchen.station.printers': { input: StationPrintersIn; output: StationPrintersOut };
    /** Changes a kitchen station, named by its id or its name, with only the fields sent: name, colour, destination, printer, place or switched on. A station switched off takes no new dishes: they go by their category, or to no station. */
    'kitchen.station.update': { input: StationPatchIn; output: StationOut };
    /** Adds up what is left to cook per dish and station across every ticket being cooked, most first, for every station or only one. */
    'kitchen.ticket.all_day': { input: AllDayIn; output: AllDayOut };
    /** Returns the kitchen display: the tickets being cooked (rush first, then VIP, then the oldest) and those waiting at the pass, with their dishes. For every station or only one; it also tells which tickets are not served yet. */
    'kitchen.ticket.board': { input: BoardIn; output: BoardOut };
    /** Returns the kitchen tickets of a check of Sales, the newest round first, with their dishes and their state. The rounds of a check merged into it come too. */
    'kitchen.ticket.by_order': { input: ByOrderIn; output: TicketsOut };
    /** Cancels a kitchen ticket still on the line, with an optional reason: it leaves the display and, if it went to paper, a void slip prints. The check in the till does not change. */
    'kitchen.ticket.cancel': { input: TicketCancelIn; output: TicketOut };
    /** Makes a kitchen ticket by hand, with no check behind it (a staff meal, a dish to remake), and sends each dish to its station. Its dishes are products of the catalogue, by id or by name, or free text; without a type it takes the settings' default. */
    'kitchen.ticket.create': { input: TicketCreateIn; output: TicketOut };
    /** Deletes a kitchen ticket made by hand that is still pending or already cancelled; a ticket from a check is cancelled instead. Deleting it again by its id changes nothing. */
    'kitchen.ticket.delete': { input: TicketRefIn; output: DeletedOut };
    /** Returns one kitchen ticket with its dishes and their state, by its id, its number («12») or its label («Table 4»). */
    'kitchen.ticket.get': { input: TicketRefIn; output: TicketOut };
    /** Lists the kitchen tickets, newest first, searching their number or label and filtering by status, type or priority. Each row says when the ticket was received, started, ready and served, so the kitchen's times can be measured by day, hour or type. */
    'kitchen.ticket.list': { input: TicketListIn; output: Page_TicketRowOut_ };
    /** Returns the newest kitchen tickets with where they go, their dishes and waiter: what a device announces as a new ticket. A round the till has just sent is included before the kitchen saves it, with the same id it keeps afterwards. */
    'kitchen.ticket.notices': { input: NoticesIn; output: NoticesOut };
    /** Marks a whole kitchen ticket ready, every dish still to do included, so it goes to the pass. With the pass on paper in the settings, it prints the pass. */
    'kitchen.ticket.ready': { input: TicketRefIn; output: TicketOut };
    /** Recalls a ticket marked ready by mistake: it leaves the pass and goes back to preparing with its ready dishes. */
    'kitchen.ticket.recall': { input: TicketRefIn; output: TicketOut };
    /** Prints a kitchen ticket again, as a copy, on its stations' printers. waits_for_device tells whether the copy waits in the queue for a device to print it. A cancelled ticket, or one whose stations are screen only, is refused. */
    'kitchen.ticket.reprint': { input: TicketRefIn; output: TicketReprintOut };
    /** Sends what is pending on an open check of Sales to the kitchen as a new round, normal or rush. Sales marks the lines sent, and the kitchen opens the ticket and prints it on its stations' printers; a round with nothing to cook is refused and nothing is marked sent. */
    'kitchen.ticket.send': { input: TicketSendIn; output: TicketOut };
    /** Marks a ticket waiting at the pass as served: it and its ready dishes leave the pass. */
    'kitchen.ticket.serve': { input: TicketRefIn; output: TicketOut };
    /** Rushes a ticket being cooked, or takes the rush away: a rush goes to the front of every display and prints a notice for the dishes still to do. A VIP ticket keeps its priority: a rush is refused. */
    'kitchen.ticket.set_rush': { input: TicketRushIn; output: TicketOut };
    /** Starts cooking a kitchen ticket: it and its pending dishes go to preparing. */
    'kitchen.ticket.start': { input: TicketRefIn; output: TicketOut };
  }
}
