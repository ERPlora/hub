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
  /** Inventory's product, if it is one. */
  product_id: string | null;
  /** The dish. */
  name: string;
  /** Its unit. */
  unit: string;
  /** Its station; none = «No station». */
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
  /** The check of Sales. */
  order_id: string;
}

export interface CatalogEntry {
  /** The category's or the product's id. */
  id: string;
  /** Its name. */
  name: string;
  /** The station it goes to today; none: no station of its own. */
  station_id: string | null;
  /** That station's name. */
  station_name: string | null;
}

export interface CatalogProduct {
  /** The category's or the product's id. */
  id: string;
  /** Its name. */
  name: string;
  /** The station it goes to today; none: no station of its own. */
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
  /** The ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** The dishes; empty: every dish of the ticket in the station's scope. */
  item_ids?: string[];
  /** Only one station: its id or its name («grill»), or «none» for the dishes with no station. Without it, every station (the pass). */
  station?: string | null;
}

export interface ItemOut {
  /** The dish's id (for a round of a check, the id of its line of Sales; for a dish of a menu, one derived from it). */
  id: string;
  /** Its place in the ticket. */
  position: number;
  /** Inventory's product, if it is one. */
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
  /** pending, preparing, ready, served, cancelled or voided. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled' | 'voided';
  /** Why the till voided it. */
  void_reason: string;
  /** When it was marked ready. */
  ready_at: string | null;
  /** The customer's allergy: the allergens, by their codes and in the order of the list, the person it is for must not eat; none if no allergy was marked. */
  allergy: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
  /** The allergens of the customer's allergy the dish contains, in the order of the list; none if it contains none of them or there is no allergy. */
  allergy_in_dish: ('gluten' | 'crustaceans' | 'egg' | 'fish' | 'peanut' | 'soy' | 'milk' | 'tree_nuts' | 'celery' | 'mustard' | 'sesame' | 'sulphites' | 'lupin' | 'molluscs')[];
}

export interface ItemRecallIn {
  /** The ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** The dishes; empty: every dish of the ticket in the station's scope. */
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
  /** Only the history of this ticket. */
  ticket_id?: string | null;
  /** From this day (the business's), included. */
  date_from?: string | null;
  /** Up to this day (the business's), included. */
  date_to?: string | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'created_at' | '-created_at' | 'action' | '-action';
}

export interface LogOut {
  /** The entry's id. */
  id: string;
  /** What happened. */
  action: 'received' | 'created' | 'started' | 'ready' | 'item_ready' | 'item_recalled' | 'item_voided' | 'served' | 'recalled' | 'cancelled' | 'rushed' | 'unrushed' | 'reprinted' | 'deleted';
  /** The ticket. */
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
  /** When. */
  created_at: string;
}

export interface ManualItemIn {
  /** A product of the catalogue. */
  product_id?: string | null;
  /** A product of the catalogue by its name. */
  product?: string | null;
  /** What to cook, when it is not a product of the catalogue. */
  name?: string;
  /** How many. */
  quantity?: number | string;
  /** A note for the cook. */
  notes?: string;
}

export interface NoticeOut {
  /** The ticket's id, the same before and after the relay saves it. */
  id: string;
  /** When the ticket was received. */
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
  /** Only tickets received from this instant on; empty = the last 24 hours. */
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
  /** A product or a category. */
  kind: 'product' | 'category';
  /** The product's or the category's id. */
  target_id: string;
  /** Its name. */
  target_name: string;
  /** The station it goes to. */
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
  /** A product of Inventory. */
  product_id?: string | null;
  /** A product of Inventory by its name. */
  product?: string | null;
  /** A category of Inventory. */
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
  /** The station. */
  station_id?: string | null;
  /** The station by its name. */
  station?: string | null;
  /** Every category of Inventory that goes to it, in full: one not listed stops going to it. */
  category_ids: string[];
  /** Every product of Inventory that goes to it whatever its category, in full: one not listed stops going to it. */
  product_ids: string[];
}

export interface RoutingSetIn {
  /** A product of Inventory. */
  product_id?: string | null;
  /** A product of Inventory by its name. */
  product?: string | null;
  /** A category of Inventory. */
  category_id?: string | null;
  /** A category of Inventory by its name. */
  category?: string | null;
  /** The station it goes to. */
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
  /** chime, bell or buzzer. */
  sound_tone: 'chime' | 'bell' | 'buzzer';
  /** Prints the pass when a ticket is ready. */
  print_pass: boolean;
  /** False: the kitchen cooks from paper and charging serves the rounds. */
  works_from_screen: boolean;
  /** The type a ticket made by hand starts with. */
  default_order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** The business's time zone (dates of the History, the ticket's day). */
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
  /** chime, bell or buzzer. */
  sound_tone?: 'chime' | 'bell' | 'buzzer' | null;
  /** Print the pass when a ticket is ready. */
  print_pass?: boolean | null;
  /** False if nobody marks anything on the screen. */
  works_from_screen?: boolean | null;
  /** The type a ticket made by hand starts with. */
  default_order_type?: 'dine_in' | 'takeaway' | 'delivery' | null;
}

export interface StationChipOut {
  /** The station; none = «No station». */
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
  /** both (screen and paper), display or printer. */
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
  /** The station's id. */
  station_id?: string | null;
  /** The station's name («grill»), when its id is not known. */
  station?: string | null;
  /** Its new name. */
  name?: string | null;
  /** Its colour, #RRGGBB. */
  color?: string | null;
  /** both, display or printer. */
  destination?: 'both' | 'display' | 'printer' | null;
  /** kitchen or bar. */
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
  /** The station's id. */
  station_id?: string | null;
  /** The station's name («grill»), when its id is not known. */
  station?: string | null;
}

export interface TicketCancelIn {
  /** The ticket's id. */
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
  /** Only tickets of this status. */
  status?: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled' | null;
  /** Only tickets of this type. */
  order_type?: 'dine_in' | 'takeaway' | 'delivery' | null;
  /** Only tickets of this priority. */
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
  /** dine_in, takeaway or delivery. */
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** normal, rush or vip. */
  priority: 'normal' | 'rush' | 'vip';
  /** pending, preparing, ready, served or cancelled. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
  /** The round of its check (1 the first). */
  round_no: number;
  /** Who sent it; empty when nobody of the staff did (an online order's round). */
  waiter: string;
  /** Its check is an online order's: the card and the paper say «Online order». */
  online: boolean;
  /** Notes of the whole ticket. */
  notes: string;
  /** The check of Sales it came from; none for one made by hand. */
  order_id: string | null;
  /** When it was sent (the card's clock counts from here). */
  received_at: string;
  /** When the kitchen started it. */
  started_at: string | null;
  /** When it was ready. */
  ready_at: string | null;
  /** When it was served. */
  served_at: string | null;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** How many times it was rushed. */
  rush_count: number;
  /** Informative total in cents (the kitchen never charges). */
  total: number;
  /** False for a round of Sales the kitchen shows but has not saved yet. */
  saved: boolean;
  /** Its dishes, in order. */
  items: ItemOut[];
  /** After an action that asked for paper: why Printing refused it; none when it did not. */
  print_error: string | null;
}

export interface TicketRefIn {
  /** The ticket's id. */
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
  /** dine_in, takeaway or delivery. */
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** normal, rush or vip. */
  priority: 'normal' | 'rush' | 'vip';
  /** pending, preparing, ready, served or cancelled. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
  /** The round of its check (1 the first). */
  round_no: number;
  /** Who sent it; empty when nobody of the staff did (an online order's round). */
  waiter: string;
  /** Its check is an online order's: the card and the paper say «Online order». */
  online: boolean;
  /** Notes of the whole ticket. */
  notes: string;
  /** The check of Sales it came from; none for one made by hand. */
  order_id: string | null;
  /** When it was sent (the card's clock counts from here). */
  received_at: string;
  /** When the kitchen started it. */
  started_at: string | null;
  /** When it was ready. */
  ready_at: string | null;
  /** When it was served. */
  served_at: string | null;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** How many times it was rushed. */
  rush_count: number;
  /** Informative total in cents (the kitchen never charges). */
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
  /** dine_in, takeaway or delivery. */
  order_type: 'dine_in' | 'takeaway' | 'delivery';
  /** normal, rush or vip. */
  priority: 'normal' | 'rush' | 'vip';
  /** pending, preparing, ready, served or cancelled. */
  status: 'pending' | 'preparing' | 'ready' | 'served' | 'cancelled';
  /** The round of its check. */
  round_no: number;
  /** How many dishes still count (not voided nor cancelled). */
  items_count: number;
  /** Informative total in cents. */
  total: number;
  /** When it was sent. */
  received_at: string;
  /** When the kitchen started it. */
  started_at: string | null;
  /** When it was ready. */
  ready_at: string | null;
  /** When it was served. */
  served_at: string | null;
  /** The check of Sales it came from. */
  order_id: string | null;
  /** False for a round the kitchen has not saved yet. */
  saved: boolean;
}

export interface TicketRushIn {
  /** The ticket's id. */
  ticket_id?: string | null;
  /** The ticket as a person says it: its number («12», «#0012», «20261014-0012») or its label («Table 4»), when its id is not known. */
  ticket?: string | null;
  /** True rushes it; false takes the rush away. */
  rush?: boolean;
}

export interface TicketSendIn {
  /** The open check whose pending lines go to the kitchen. */
  order_id: string;
  /** What the kitchen reads as the check's name (Table 4); empty: the check's title. */
  label?: string;
  /** dine_in, takeaway or delivery. */
  channel?: 'dine_in' | 'takeaway' | 'delivery';
  /** rush sends it urgent. */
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
    /** **How to call it:** ```js client.api.call('kitchen.item.bump', {...}) ``` With an API key: `POST /kitchen/items/bump` **In the manual:** - A menu of the day on the ticket (`KITCHEN-F06`) - Mark dishes ready (`KITCHEN-F11`) */
    'kitchen.item.bump': { input: ItemBumpIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.item.recall', {...}) ``` With an API key: `POST /kitchen/items/recall` **In the manual:** - Recall what was marked by mistake (`KITCHEN-F12`) */
    'kitchen.item.recall': { input: ItemRecallIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.log.list', {...}) ``` With an API key: `GET /kitchen/log` **In the manual:** - Look up the kitchen history (`KITCHEN-F25`) */
    'kitchen.log.list': { input: LogListIn; output: Page_LogOut_ };
    /** What a station's window offers in its two selections: every live category and product of Inventory, each with the station it goes to today. The model reads the routing from its list, so it is no tool of the assistant. **How to call it:** ```js client.api.call('kitchen.routing.catalog', {}) ``` With an API key: `GET /kitchen/routing/catalog` **In the manual:** - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.routing.catalog': { input: Record<string, never>; output: RoutingCatalogOut };
    /** **How to call it:** ```js client.api.call('kitchen.routing.clear', {...}) ``` With an API key: `POST /kitchen/routing/clear` **In the manual:** - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.routing.clear': { input: RoutingClearIn; output: RouteOut };
    /** **How to call it:** ```js client.api.call('kitchen.routing.list', {...}) ``` With an API key: `GET /kitchen/routing` **In the manual:** - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.routing.list': { input: RoutingListIn; output: Page_RouteOut_ };
    /** Sets everything a station receives at once: exactly the categories and products listed go to it; what it had and is not listed stops going to it (it goes by its category, or to no station), and what went to another station moves to it. Both lists go in full, by the ids Inventory gives them. Only the rounds sent from now on follow it. A station switched off takes nothing new. **How to call it:** ```js client.api.call('kitchen.routing.replace', {...}) ``` With an API key: `POST /kitchen/routing/replace` **In the manual:** - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.routing.replace': { input: RoutingReplaceIn; output: StationOut };
    /** **How to call it:** ```js client.api.call('kitchen.routing.set', {...}) ``` With an API key: `POST /kitchen/routing` **In the manual:** - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.routing.set': { input: RoutingSetIn; output: RouteOut };
    /** **How to call it:** ```js client.api.call('kitchen.settings.get', {}) ``` With an API key: `GET /kitchen/settings` **In the manual:** - Adjust the kitchen display (`KITCHEN-F26`) */
    'kitchen.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** **How to call it:** ```js client.api.call('kitchen.settings.update', {...}) ``` With an API key: `POST /kitchen/settings` **In the manual:** - Adjust the kitchen display (`KITCHEN-F26`) */
    'kitchen.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    /** Creates a kitchen station (grill, bar, desserts) with its colour, whether it goes to the screen, to paper or both, and its printer: the kitchen or bar function prints it on the active printer of that function; printer_name only for one of the business's printers, by its name as Printing lists it. A new station gets nothing until products or categories are routed to it (kitchen.routing.replace): whatever has no route goes to no station. **How to call it:** ```js client.api.call('kitchen.station.create', {...}) ``` With an API key: `POST /kitchen/stations` **In the manual:** - Create a station (`KITCHEN-F01`) - Edit, rename or switch off a station (`KITCHEN-F02`) - Delete a station (`KITCHEN-F03`) */
    'kitchen.station.create': { input: StationIn; output: StationOut };
    /** **How to call it:** ```js client.api.call('kitchen.station.delete', {...}) ``` With an API key: `POST /kitchen/stations/delete` **In the manual:** - Create a station (`KITCHEN-F01`) - Edit, rename or switch off a station (`KITCHEN-F02`) - Delete a station (`KITCHEN-F03`) */
    'kitchen.station.delete': { input: StationRefIn; output: DeletedOut };
    /** One station by its id or its name, for the assistant's card (``schemas.A_STATION``) and for a link to a station's window, which reads it by its id; the model reads the stations from their list, so it is no tool of the assistant. **How to call it:** ```js client.api.call('kitchen.station.get', {...}) ``` With an API key: `GET /kitchen/stations/detail` **In the manual:** - Edit, rename or switch off a station (`KITCHEN-F02`) - Delete a station (`KITCHEN-F03`) - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.station.get': { input: StationRefIn; output: StationOut };
    /** **How to call it:** ```js client.api.call('kitchen.station.list', {...}) ``` With an API key: `GET /kitchen/stations` **In the manual:** - Create a station (`KITCHEN-F01`) - Edit, rename or switch off a station (`KITCHEN-F02`) - Delete a station (`KITCHEN-F03`) - Send products and categories to a station (and remove them) (`KITCHEN-F04`) */
    'kitchen.station.list': { input: StationListIn; output: Page_StationOut_ };
    /** The printers a station's dialog offers. Given a printer's name, the refusal of one the business does not have: the check of a station's writes before the assistant's card. **How to call it:** ```js client.api.call('kitchen.station.printers', {...}) ``` With an API key: `GET /kitchen/stations/printers` */
    'kitchen.station.printers': { input: StationPrintersIn; output: StationPrintersOut };
    /** **How to call it:** ```js client.api.call('kitchen.station.update', {...}) ``` With an API key: `POST /kitchen/stations/update` **In the manual:** - Create a station (`KITCHEN-F01`) - Edit, rename or switch off a station (`KITCHEN-F02`) - Delete a station (`KITCHEN-F03`) */
    'kitchen.station.update': { input: StationPatchIn; output: StationOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.all_day', {...}) ``` With an API key: `GET /kitchen/all_day` **In the manual:** - See how much is left to cook (`KITCHEN-F15`) */
    'kitchen.ticket.all_day': { input: AllDayIn; output: AllDayOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.board', {...}) ``` With an API key: `GET /kitchen/board` **In the manual:** - A menu of the day on the ticket (`KITCHEN-F06`) - Notes on each dish (`KITCHEN-F07`) - See the kitchen board (`KITCHEN-F10`) - Serve what is ready (`KITCHEN-F13`) - Give Cash register the tickets still under way (`KITCHEN-F31`) - Highlight the customer's allergy on the card and on paper (`KITCHEN-F32`) */
    'kitchen.ticket.board': { input: BoardIn; output: BoardOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.by_order', {...}) ``` With an API key: `GET /kitchen/tickets/by_order` **In the manual:** - Follow the check's tickets from the till (`KITCHEN-F19`) */
    'kitchen.ticket.by_order': { input: ByOrderIn; output: TicketsOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.cancel', {...}) ``` With an API key: `POST /kitchen/tickets/cancel` **In the manual:** - Cancel a ticket (`KITCHEN-F22`) */
    'kitchen.ticket.cancel': { input: TicketCancelIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.create', {...}) ``` With an API key: `POST /kitchen/tickets` **In the manual:** - Create a ticket by hand (`KITCHEN-F23`) */
    'kitchen.ticket.create': { input: TicketCreateIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.delete', {...}) ``` With an API key: `POST /kitchen/tickets/delete` **In the manual:** - Delete a ticket (`KITCHEN-F24`) */
    'kitchen.ticket.delete': { input: TicketRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.get', {...}) ``` With an API key: `GET /kitchen/tickets/detail` **In the manual:** - Move a ticket from the Tickets list (`KITCHEN-F21`) - Highlight the customer's allergy on the card and on paper (`KITCHEN-F32`) */
    'kitchen.ticket.get': { input: TicketRefIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.list', {...}) ``` With an API key: `GET /kitchen/tickets` **In the manual:** - Move a ticket from the Tickets list (`KITCHEN-F21`) - Highlight the customer's allergy on the card and on paper (`KITCHEN-F32`) */
    'kitchen.ticket.list': { input: TicketListIn; output: Page_TicketRowOut_ };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.notices', {...}) ``` With an API key: `GET /kitchen/tickets/notices` **In the manual:** - Receive the round the till sends (`KITCHEN-F05`) - Ring when a ticket arrives (`KITCHEN-F16`) */
    'kitchen.ticket.notices': { input: NoticesIn; output: NoticesOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.ready', {...}) ``` With an API key: `POST /kitchen/tickets/ready` **In the manual:** - Move a ticket from the Tickets list (`KITCHEN-F21`) */
    'kitchen.ticket.ready': { input: TicketRefIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.recall', {...}) ``` With an API key: `POST /kitchen/tickets/recall` **In the manual:** - Move a ticket from the Tickets list (`KITCHEN-F21`) */
    'kitchen.ticket.recall': { input: TicketRefIn; output: TicketOut };
    /** Prints a kitchen ticket again, as a copy, on its stations' printers. waits_for_device tells whether it waits in the queue for a device to print it. **How to call it:** ```js client.api.call('kitchen.ticket.reprint', {...}) ``` With an API key: `POST /kitchen/tickets/reprint` **In the manual:** - Reprint a ticket (`KITCHEN-F09`) */
    'kitchen.ticket.reprint': { input: TicketRefIn; output: TicketReprintOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.send', {...}) ``` With an API key: `POST /kitchen/tickets/send` **In the manual:** - A menu of the day on the ticket (`KITCHEN-F06`) - Notes on each dish (`KITCHEN-F07`) - Send the round from the till, normal or rush (`KITCHEN-F18`) - Highlight the customer's allergy on the card and on paper (`KITCHEN-F32`) */
    'kitchen.ticket.send': { input: TicketSendIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.serve', {...}) ``` With an API key: `POST /kitchen/tickets/serve` **In the manual:** - Serve what is ready (`KITCHEN-F13`) */
    'kitchen.ticket.serve': { input: TicketRefIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.set_rush', {...}) ``` With an API key: `POST /kitchen/tickets/set_rush` **In the manual:** - Mark a round rush from the kitchen display (`KITCHEN-F14`) - Mark a round rush from the till (`KITCHEN-F20`) */
    'kitchen.ticket.set_rush': { input: TicketRushIn; output: TicketOut };
    /** **How to call it:** ```js client.api.call('kitchen.ticket.start', {...}) ``` With an API key: `POST /kitchen/tickets/start` **In the manual:** - Move a ticket from the Tickets list (`KITCHEN-F21`) */
    'kitchen.ticket.start': { input: TicketRefIn; output: TicketOut };
  }
}
