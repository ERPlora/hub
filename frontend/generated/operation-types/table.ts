// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

/** Deleting a closed check names it by its id alone. */
export interface ByIdIn {
  /** The table check's id. */
  id: string;
}

export interface ByOrderIn {
  /** The check of Sales. */
  order_id: string;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface FloorStatusOut {
  /** Tables in use (not deleted, active): the plan is set up with one. */
  usable_tables: number;
  /** Zones of the room. */
  zones: number;
}

export interface HoldByReservationIn {
  /** The reservation of Reservations whose hold of a table is wanted. */
  reservation_id: string;
}

export interface HoldFoundOut {
  /** The hold's id. */
  id: string;
  /** Its table with its zone, whom it is for and when. */
  label: string;
}

export interface HoldListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the ones of the table with this number. */
  table?: string | null;
  /** Only the ones of this zone's tables, by its name. */
  zone?: string | null;
  /** Only the ones whose name painted on the table contains this. */
  label?: string | null;
  /** Only the ones on at some time of this day of the business. */
  day?: string | null;
}

export interface HoldListedOut {
  /** The hold's id. */
  id: string;
  /** The table held. */
  table_id: string;
  /** manual or reservation. */
  source: 'manual' | 'reservation';
  /** Its reference. */
  source_ref: string;
  /** When it starts. */
  held_from: string;
  /** When it ends. */
  held_until: string;
  /** Guests expected. */
  party_size: number;
  /** The name painted. */
  label: string;
  /** held, consumed, released or expired. */
  status: 'held' | 'consumed' | 'released' | 'expired';
  /** Its table with its zone. */
  table_label: string;
}

export interface HoldOut {
  /** The hold's id. */
  id: string;
  /** The table held. */
  table_id: string;
  /** manual or reservation. */
  source: 'manual' | 'reservation';
  /** Its reference. */
  source_ref: string;
  /** When it starts. */
  held_from: string;
  /** When it ends. */
  held_until: string;
  /** Guests expected. */
  party_size: number;
  /** The name painted. */
  label: string;
  /** held, consumed, released or expired. */
  status: 'held' | 'consumed' | 'released' | 'expired';
}

export interface HoldPage {
  /** The rows of this page. */
  rows: HoldListedOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface HoldPlaceIn {
  /** The table to hold. */
  table_id?: string | null;
  /** The number of the table to hold. */
  table?: string | null;
  /** Its zone, when the same number is in several zones. */
  zone?: string | null;
  /** A reference of this hold: asking again with it changes the same hold. */
  source_ref: string;
  /** When it starts, with its time zone. */
  held_from: string;
  /** When it ends, with its time zone. */
  held_until: string;
  /** Guests expected (0 = not said). */
  party_size?: number;
  /** The name painted on the table, e.g. Pedro. */
  label?: string;
}

export interface HoldRefIn {
  /** The hold's reference. */
  source_ref: string;
  /** Who held it: manual (by hand) or reservation. */
  source?: 'manual' | 'reservation';
}

export interface HoldReleaseIn {
  /** The hold's reference. */
  source_ref: string;
  /** Who held it: manual (by hand) or reservation. */
  source?: 'manual' | 'reservation';
}

export interface HoldShownOut {
  /** The name of the reservation ('' once the customer's data was erased). */
  label: string;
  /** The customer's personal data was erased: paint «Deleted customer». */
  erased: boolean;
  /** When the reservation starts. */
  held_from: string;
  /** When it ends. */
  held_until: string;
  /** Its guests (0 = not said). */
  party_size: number;
  /** Whether it already paints the table Reserved (from an hour before). */
  reserving: boolean;
}

export interface LineOut {
  /** The line's id. */
  id: string;
  /** Its name, as «Split check» lists it. */
  name: string;
  /** Quantity. */
  quantity: string;
  /** Unit of the quantity. */
  unit: string;
}

export interface LineRefIn {
  /** The line's id, in the check of Sales of a table check. */
  id: string;
}

export interface Page_SessionOut_ {
  /** The rows of this page. */
  rows: SessionOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_TableOut_ {
  /** The rows of this page. */
  rows: TableOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_WaiterOut_ {
  /** The rows of this page. */
  rows: WaiterOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface Page_ZoneOut_ {
  /** The rows of this page. */
  rows: ZoneOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface ReservationShownOut {
  /** The reservation. */
  reservation_id: string;
  /** Its name ('' once the customer's data was erased). */
  label: string;
  /** The customer's personal data was erased: paint «Deleted customer». */
  erased: boolean;
  /** When it starts. */
  held_from: string;
  /** Its guests (0 = not said). */
  party_size: number;
}

export interface SessionCloseIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** The check of Sales the screen saw on it: a different one now refuses the close. */
  order_id?: string | null;
  /** A note added to the check's notes. */
  notes?: string | null;
}

export interface SessionGuestsIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** How many sit now. */
  guests_count: number;
}

export interface SessionLinkOrderIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** The open check of Sales that becomes the table's. */
  order_id: string;
}

export interface SessionListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the table's number. */
  search?: string | null;
  /** Part of the table's number (the column filter). */
  table_number?: string | null;
  /** open, closed, transferred, merged or parked; without it, every check. */
  status?: 'open' | 'closed' | 'transferred' | 'merged' | 'parked' | null;
  /** Only the checks of this zone's tables. */
  zone_id?: string | null;
  /** Only the checks this person opened. */
  waiter_id?: string | null;
  /** Only the checks of this table. */
  table_id?: string | null;
  /** Opened on this business day or later. */
  opened_from?: string | null;
  /** Opened on this business day or earlier. */
  opened_to?: string | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'opened_at' | '-opened_at' | 'closed_at' | '-closed_at' | 'table_number' | '-table_number' | 'zone_name' | '-zone_name' | 'guests_count' | '-guests_count' | 'paid_total' | '-paid_total' | 'status' | '-status';
}

export interface SessionMergeIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** The check that stays (another one of the same table too). */
  into_session_id?: string | null;
  /** The table whose check stays. */
  into_table_id?: string | null;
  /** The number of the table whose check stays. */
  into_table?: string | null;
  /** That table's zone, when its number repeats. */
  into_zone?: string | null;
}

export interface SessionOpenIn {
  /** The table to seat. */
  table_id?: string | null;
  /** The number of the table to seat, e.g. «4». */
  table?: string | null;
  /** Its zone, when the same number is in several zones. */
  zone?: string | null;
  /** How many sit; empty = the reservation's guests, else the table's seats. */
  guests_count?: number | null;
  /** Notes of the check. */
  notes?: string;
  /** An open check of Sales to bring to the table (e.g. a bar check); empty = a new one. */
  order_id?: string | null;
  /** The customer of the check. */
  customer_id?: string | null;
  /** The customer's name or phone, when the id is not known. */
  customer?: string | null;
  /** The reservation whose party sits: only its hold of the table is spent, and Reservations marks it Seated with this check; empty = every hold already showing the table Reserved. */
  reservation_id?: string | null;
  /** The party has no reservation: the reservations keep the table, Reserved again once they leave, and neither their guests nor their customer are taken. */
  walk_in?: boolean;
  /** Where a new check comes from: pos, the till; online, a customer's order from their phone. */
  source?: 'pos' | 'online';
}

export interface SessionOut {
  /** The table check's id. */
  id: string;
  /** Its table (none when parked). */
  table_id: string | null;
  /** Its table's number. */
  table_number: string | null;
  /** Where the check is, in the reader's language: its table with its zone («5 (Terrace)»), or «Parked». */
  label: string;
  /** Its table's zone. */
  zone_id: string | null;
  /** Its zone's name. */
  zone_name: string | null;
  /** Its open check of Sales. */
  order_id: string | null;
  /** Guests. */
  guests_count: number;
  /** open, closed, transferred, merged or parked. */
  status: 'open' | 'closed' | 'transferred' | 'merged' | 'parked';
  /** Its status as the screens name it, in the reader's language. */
  status_label: string;
  /** Who opened it (serves it). */
  waiter_id: string;
  /** Their name. */
  waiter_name: string;
  /** When it opened. */
  opened_at: string;
  /** When it ended. */
  closed_at: string | null;
  /** How long it has been at its table, until it ended or now («70 min»). */
  duration: string;
  /** Notes. */
  notes: string;
  /** The check it was split from. */
  split_from_id: string | null;
  /** The check it was transferred from. */
  transferred_from_id: string | null;
  /** The check it was merged into. */
  merged_into_id: string | null;
  /** What its check of Sales charged, in minor units of its currency (none yet: null). */
  paid_total: number | null;
  /** ISO 4217 currency its check was charged in: its sales', never rewritten (none yet: null). */
  currency: string | null;
  /** The decimals of that currency as the server counts them (0 in JPY; none yet: null). */
  currency_decimals: number | null;
  /** The customer of the check, if any. */
  customer_id: string | null;
  /** Their name. */
  customer_name: string | null;
}

export interface SessionRefIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
}

export interface SessionRestoreIn {
  /** The parked check. */
  id: string;
  /** The table it sits at. */
  table_id?: string | null;
  /** The number of the table it sits at. */
  table?: string | null;
  /** That table's zone, when its number repeats. */
  zone?: string | null;
  /** The reservation whose party sits: only its hold of the table is spent, and Reservations marks it Seated with this check; empty = every hold already showing the table Reserved. */
  reservation_id?: string | null;
  /** The party has no reservation: the reservations keep the table, Reserved again once they leave, and neither their guests nor their customer are taken. */
  walk_in?: boolean;
}

export interface SessionSplitIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** The lines of its check of Sales that move to the new check; none = a blank one. */
  line_ids?: string[];
  /** Guests of the new check. */
  guests_count?: number;
  /** Notes of the new check. */
  notes?: string;
}

export interface SessionTransferIn {
  /** The table check's id. */
  id?: string | null;
  /** The number of the table the check is open at, when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** The table it goes to. */
  to_table_id?: string | null;
  /** The number of the table it goes to. */
  to_table?: string | null;
  /** That table's zone, when its number repeats. */
  to_zone?: string | null;
  /** The reservation whose party sits: only its hold of the table is spent, and Reservations marks it Seated with this check; empty = every hold already showing the table Reserved. */
  reservation_id?: string | null;
  /** The party has no reservation: the reservations keep the table, Reserved again once they leave, and neither their guests nor their customer are taken. */
  walk_in?: boolean;
}

export interface SessionsOut {
  /** The table checks. */
  rows: SessionOut[];
}

export interface SettingsIn {
  /** Ask the guests when seating a table. */
  prompt_guests_on_seat?: boolean | null;
  /** Amber after these minutes (1 to 600). */
  timer_warning_minutes?: number | null;
  /** Red after these minutes (1 to 600). */
  timer_critical_minutes?: number | null;
}

export interface SettingsOut {
  /** Ask the guests when seating a table. */
  prompt_guests_on_seat: boolean;
  /** An open check turns amber after these minutes. */
  timer_warning_minutes: number;
  /** And red after these. */
  timer_critical_minutes: number;
  /** A reservation paints its table Reserved this long before. */
  reserved_lead_minutes: number;
  /** The business's time zone (IANA). */
  timezone: string;
}

export interface SplitOut {
  /** The check that was split. */
  session: SessionOut;
  /** The new check, at the same table. */
  new_session: SessionOut;
}

export interface TableBulkIn {
  /** The zone they go in. */
  zone_id?: string | null;
  /** The name of the zone they go in, when its id is not known. */
  zone?: string | null;
  /** How many tables (1 to 100). */
  count: number;
  /** What goes before each number, e.g. T for T1, T2… */
  prefix?: string;
  /** The first number. */
  start_number?: number;
  /** Seats of each one. */
  capacity?: number;
  /** square, round or rectangle. */
  shape?: 'square' | 'round' | 'rectangle';
}

export interface TableCheckOut {
  /** The table check's id. */
  id: string;
  /** Its open check of Sales. */
  order_id: string | null;
  /** Guests. */
  guests_count: number;
  /** When they sat down. */
  opened_at: string;
  /** Who serves them. */
  waiter_name: string;
  /** The customer of the check, if any. */
  customer_id: string | null;
  /** Their name. */
  customer_name: string | null;
  /** The check it was split from. */
  split_from_id: string | null;
}

export interface TableIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The zone it goes in. */
  zone_id?: string | null;
  /** The name of the zone it goes in, when its id is not known. */
  zone?: string | null;
  /** Its number or name (S1, Terrace A); empty = the first free number of the zone. */
  number?: string | null;
  /** An optional name. */
  name?: string;
  /** Seats. */
  capacity?: number;
  /** square, round or rectangle. */
  shape?: 'square' | 'round' | 'rectangle';
  /** Where on the plan (pixels); empty = the first free spot. */
  position_x?: number | null;
  /** Where on the plan (pixels); empty = the first free spot. */
  position_y?: number | null;
  /** Its box on the plan, in pixels (72 by default). */
  width?: number | null;
  /** Its box on the plan, in pixels (72 by default). */
  height?: number | null;
}

export interface TableListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the table's number or name. */
  search?: string | null;
  /** Part of the table's number. */
  number?: string | null;
  /** Part of the table's name. */
  name?: string | null;
  /** Only the tables of this zone. */
  zone_id?: string | null;
  /** Only the tables of the zone with this name. */
  zone?: string | null;
  /** Only the tables available, occupied, reserved, blocked or inactive (out of the service view) right now, as the list shows them. */
  status?: 'available' | 'occupied' | 'reserved' | 'blocked' | 'inactive' | null;
  /** Only the tables of this shape. */
  shape?: 'square' | 'round' | 'rectangle' | null;
  /** Only the active tables (true) or the inactive ones, out of the service view (false). */
  is_active?: boolean | null;
  /** Only the tables that serve (active, in an active zone): the service view's. */
  in_service?: boolean | null;
  /** Fewest seats. */
  capacity_min?: number | null;
  /** Most seats. */
  capacity_max?: number | null;
  /** Order (numbers in natural order); a leading '-' reverses it. */
  sort?: 'number' | '-number' | 'name' | '-name' | 'zone_name' | '-zone_name' | 'capacity' | '-capacity' | 'status' | '-status';
}

export interface TableMoveIn {
  /** The table's id. */
  id: string;
  /** Left edge on the plan, in pixels. */
  position_x: number;
  /** Top edge on the plan, in pixels. */
  position_y: number;
  /** Its box's width, in pixels; empty keeps it. */
  width?: number | null;
  /** Its box's height, in pixels; empty keeps it. */
  height?: number | null;
}

export interface TableOut {
  /** The table's id. */
  id: string;
  /** Number. */
  number: string;
  /** The table as the room's screens name it, in the reader's language: its number with its zone («5 (Terrace)»), since the number repeats across zones. */
  label: string;
  /** Name. */
  name: string;
  /** Seats. */
  capacity: number;
  /** Shape. */
  shape: 'square' | 'round' | 'rectangle';
  /** available, occupied, reserved or blocked, right now. */
  status: 'available' | 'occupied' | 'reserved' | 'blocked';
  /** Out of service. */
  blocked: boolean;
  /** Active (switched on). */
  is_active: boolean;
  /** Its zone. */
  zone_id: string | null;
  /** Its zone's name. */
  zone_name: string | null;
  /** Active, in an active zone: it shows in the service view. */
  in_service: boolean;
  /** Its status as the list shows it: inactive when it is out of the service view and no check is open at it, else its status. */
  shown_status: 'available' | 'occupied' | 'reserved' | 'blocked' | 'inactive';
  /** Left edge on the plan. */
  position_x: number;
  /** Top edge on the plan. */
  position_y: number;
  /** Width of its box. */
  width: number;
  /** Height of its box. */
  height: number;
  /** Guests seated (all its open checks), when occupied. */
  guests: number | null;
  /** Since when it is occupied. */
  since: string | null;
  /** Who serves it ('' when free). */
  waiter_name: string;
  /** Its open checks (two after a split), oldest first. */
  checks: TableCheckOut[];
  /** Its earliest reservation of today or of the first hour after midnight, if any. */
  hold: HoldShownOut | null;
  /** The reservations painting it Reserved right now, earliest first: seating it says which one's party sits, or that it has none. */
  reservations: ReservationShownOut[];
  /** What is left to charge on all its open checks of Sales, in cents of the business's currency, when occupied (0 while nothing is ordered); null otherwise. */
  amount: number | null;
  /** Whether it has asked for the bill: the bill of one of its open checks was printed for the table in Sales. It stays until that check is charged in full or deleted; false when nobody sits at it. */
  bill_requested: boolean;
}

export interface TablePatchIn {
  /** The table's id. */
  id?: string | null;
  /** The table's number (or its name), when its id is not known, e.g. «4». */
  table?: string | null;
  /** The name of the table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** The new number. */
  number?: string | null;
  /** The new name (empty removes it). */
  name?: string | null;
  /** The new seats. */
  capacity?: number | null;
  /** The new shape. */
  shape?: 'square' | 'round' | 'rectangle' | null;
  /** The zone it moves to. */
  move_to_zone_id?: string | null;
  /** The name of the zone it moves to. */
  move_to_zone?: string | null;
  /** Out of service (true: nobody is seated there) or back in service (false). */
  blocked?: boolean | null;
  /** Active (true) or inactive, out of the service view (false). */
  is_active?: boolean | null;
}

export interface TableRefIn {
  /** The table's id. */
  id?: string | null;
  /** The table's number (or its name), when its id is not known, e.g. «4». */
  table?: string | null;
  /** The name of the table's zone, when the same number is in several zones. */
  zone?: string | null;
}

export interface TablesOut {
  /** The tables created. */
  rows: TableOut[];
}

export interface WaiterListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the person's name. */
  search?: string | null;
}

export interface WaiterOut {
  /** The person's id. */
  id: string;
  /** Their name. */
  name: string;
}

export interface ZoneIn {
  /** The zone's name, e.g. Dining room, Terrace, Bar. */
  name: string;
  /** Only a description the person asks to put on the zone: empty unless they ask, never written from what else they say of it (what it is for, who sits there). */
  description?: string;
  /** Its colour in the list of zones. */
  color?: 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'medium';
  /** Its place among the zones; empty = the last one. */
  sort_order?: number | null;
}

export interface ZoneListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the zone's name. */
  search?: string | null;
  /** Part of the zone's name (the column filter). */
  name?: string | null;
  /** Only the zones of this colour. */
  color?: 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'medium' | null;
  /** Only the active (true) or the inactive (false) zones. */
  is_active?: boolean | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'sort_order' | '-sort_order' | 'name' | '-name' | 'color' | '-color' | 'table_count' | '-table_count' | 'available_count' | '-available_count' | 'is_active' | '-is_active';
}

export interface ZoneOut {
  /** The zone's id. */
  id: string;
  /** Name. */
  name: string;
  /** Description. */
  description: string;
  /** Colour. */
  color: 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'medium';
  /** Place among the zones. */
  sort_order: number;
  /** Whether it is in service. */
  is_active: boolean;
  /** Tables in use in the zone. */
  table_count: number;
  /** Of them, how many are free right now. */
  available_count: number;
}

export interface ZonePatchIn {
  /** The zone's id. */
  id?: string | null;
  /** The zone's name, when its id is not known (e.g. said aloud). */
  zone?: string | null;
  /** The new name. */
  name?: string | null;
  /** The new description. */
  description?: string | null;
  /** The new colour. */
  color?: 'primary' | 'secondary' | 'tertiary' | 'success' | 'warning' | 'danger' | 'medium' | null;
  /** The new place among the zones. */
  sort_order?: number | null;
  /** Active (true) or out of service (false): an inactive zone leaves the service view. */
  is_active?: boolean | null;
}

export interface ZoneRefIn {
  /** The zone's id. */
  id?: string | null;
  /** The zone's name, when its id is not known (e.g. said aloud). */
  zone?: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'table.floor.status': { input: Record<string, never>; output: FloorStatusOut };
    'table.hold.by_reservation': { input: HoldByReservationIn; output: HoldOut };
    /** The hold still on that a release takes by its reference, named as its card names it: the release checks it before its card, so one no longer there draws none. */
    'table.hold.find': { input: HoldRefIn; output: HoldFoundOut };
    'table.hold.list': { input: HoldListIn; output: HoldPage };
    'table.hold.place': { input: HoldPlaceIn; output: HoldOut };
    /** Releases a table set aside, by the hold's reference (table.hold.list gives those set aside by hand): its name is forgotten. */
    'table.hold.release': { input: HoldReleaseIn; output: HoldOut };
    'table.session.by_order': { input: ByOrderIn; output: SessionsOut };
    'table.session.close': { input: SessionCloseIn; output: SessionOut };
    /** Deletes a finished table check from the history (an open or parked one is refused). It is kept as deleted, with its trail through the tables. It goes by its id, from table.session.list (status=closed). */
    'table.session.delete': { input: ByIdIn; output: DeletedOut };
    'table.session.get': { input: SessionRefIn; output: SessionOut };
    'table.session.line': { input: LineRefIn; output: LineOut };
    /** Links an open check of Sales (opened apart, at the till or the bar) to a table's open check that has none yet; it takes the table's title. The check of Sales goes by its id, from sale.order.list; at a table with two checks, the table's check goes by its own, from table.table.get. A party at a free table with a check of the till is seated with table.session.open. */
    'table.session.link_order': { input: SessionLinkOrderIn; output: SessionOut };
    'table.session.list': { input: SessionListIn; output: Page_SessionOut_ };
    'table.session.merge': { input: SessionMergeIn; output: SessionOut };
    /** Seats a party at a free or reserved table: its check opens in Sales with the table's title. Without guests, the reservation's or the table's seats. order_id brings an open or parked check of Sales to the table. At a table reservations hold, reservation_id says whose party it is and walk_in that it has no reservation. */
    'table.session.open': { input: SessionOpenIn; output: SessionOut };
    'table.session.park': { input: SessionRefIn; output: SessionOut };
    /** Seats a parked check at a free table again, with its guests, waiter and opening time; its check of Sales takes the table's title. The parked check goes by its id, from table.session.list (status=parked). At a table reservations hold, reservation_id says whose party it is and walk_in that it has no reservation. */
    'table.session.restore': { input: SessionRestoreIn; output: SessionOut };
    'table.session.set_guests': { input: SessionGuestsIn; output: SessionOut };
    'table.session.split': { input: SessionSplitIn; output: SplitOut };
    /** Moves a table's check to a free or reserved table: the same check of Sales with that table's title, its guests, waiter and notes; the old table frees if nothing else sits there. At a table reservations hold, reservation_id says whose party it is and walk_in that it has no reservation. */
    'table.session.transfer': { input: SessionTransferIn; output: SessionOut };
    'table.settings.get': { input: Record<string, never>; output: SettingsOut };
    'table.settings.update': { input: SettingsIn; output: SettingsOut };
    'table.table.bulk_create': { input: TableBulkIn; output: TablesOut };
    'table.table.create': { input: TableIn; output: TableOut };
    'table.table.delete': { input: TableRefIn; output: DeletedOut };
    'table.table.get': { input: TableRefIn; output: TableOut };
    'table.table.list': { input: TableListIn; output: Page_TableOut_ };
    'table.table.move': { input: TableMoveIn; output: TableOut };
    'table.table.update': { input: TablePatchIn; output: TableOut };
    'table.waiter.list': { input: WaiterListIn; output: Page_WaiterOut_ };
    'table.zone.create': { input: ZoneIn; output: ZoneOut };
    'table.zone.delete': { input: ZoneRefIn; output: DeletedOut };
    'table.zone.get': { input: ZoneRefIn; output: ZoneOut };
    'table.zone.list': { input: ZoneListIn; output: Page_ZoneOut_ };
    'table.zone.update': { input: ZonePatchIn; output: ZoneOut };
  }
}
