// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BlockedDateDetailOut {
  /** The blocked date's id. */
  id: string;
  /** The day blocked. */
  date: string;
  /** Why (holiday, closure, private event). */
  reason: string;
  /** True when the whole day is blocked. */
  is_full_day: boolean;
  /** From what time, when only some hours are blocked. */
  blocked_from: string | null;
  /** Until what time (included). */
  blocked_until: string | null;
  /** The words it is named by, in the caller's language, as the book's screens say it: «15 oct 2026 · 13:00–16:00». */
  label: string;
}

export interface BlockedDateIn {
  /** The day, YYYY-MM-DD. */
  date: string;
  /** Why: a holiday, a closure, a private event. */
  reason?: string;
  /** True blocks the whole day; false, only the hours given. */
  is_full_day?: boolean;
  /** From, HH:MM, when only some hours are blocked. */
  blocked_from?: string | null;
  /** Until, HH:MM (included), when only some hours are blocked. */
  blocked_until?: string | null;
}

export interface BlockedDateListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** From this day (included). */
  date_from?: string | null;
  /** Until this day (included). */
  date_to?: string | null;
  /** Only whole days (true) or only some hours (false). */
  is_full_day?: boolean | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'date' | '-date' | 'reason' | '-reason' | 'is_full_day' | '-is_full_day';
}

export interface BlockedDateOut {
  /** The blocked date's id. */
  id: string;
  /** The day blocked. */
  date: string;
  /** Why (holiday, closure, private event). */
  reason: string;
  /** True when the whole day is blocked. */
  is_full_day: boolean;
  /** From what time, when only some hours are blocked. */
  blocked_from: string | null;
  /** Until what time (included). */
  blocked_until: string | null;
}

export interface BlockedDatePage {
  /** The rows of this page. */
  rows: BlockedDateOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface BlockedDateRefIn {
  /** The blocked date's id. */
  id?: string | null;
  /** Its day, YYYY-MM-DD, when the id is not known. */
  date?: string | null;
}

export interface CancelIn {
  /** The reservation's id. */
  id?: string | null;
  /** The guest's name (or phone, for whoever sees it), when the id is not known («Ana», «600 111 222»). */
  guest?: string | null;
  /** The reservation's day, YYYY-MM-DD, to tell it apart when the guest has several. */
  day?: string | null;
  /** Why it is cancelled (optional). */
  reason?: string;
  /** Only for a channel acting for the guest herself (WhatsApp): her customer card. The reservation must be hers; the table, the internal notes and booking anyway stay the restaurant's, and her own booking rules apply. */
  on_behalf_of?: string | null;
}

export interface ConvertedOut {
  /** The entry, converted. */
  entry: WaitlistOut;
  /** The reservation it became. */
  reservation: ReservationOut;
}

export interface DayIn {
  /** The day, YYYY-MM-DD; empty = the business's today. */
  date?: string | null;
}

export interface DayOut {
  /** The day. */
  date: string;
  /** The business's today. */
  today: string;
  /** The business's time zone. */
  timezone: string;
  /** True when the whole day is blocked. */
  closed: boolean;
  /** The day's blocks. */
  blocks: BlockedDateOut[];
  /** True when Schedules governs the day. */
  hours_restricted: boolean;
  /** The day's opening spans (empty and restricted = closed). */
  spans: SpanOut[];
  /** The day's slots, by start, with what they hold. */
  slots: SlotLoadOut[];
  /** The day's live reservations (not cancelled nor no-show). */
  reservations: number;
  /** Their guests: the day's covers. */
  covers: number;
}

export interface DeletedOut {
  /** The id of what was deleted. */
  id: string;
}

export interface FreeTableOut {
  /** The table's id. */
  id: string;
  /** Its number. */
  number: string;
  /** As it is read: «5 (Terrace)». */
  label: string;
  /** Its zone. */
  zone_name: string;
  /** Its seats. */
  capacity: number;
  /** True when the party fits its seats. */
  fits: boolean;
  /** True when no live reservation holds it at that time. */
  free: boolean;
  /** When the reservation that holds it starts. */
  taken_from: string | null;
  /** When it ends. */
  taken_until: string | null;
}

export interface FreeTablesOut {
  /** The tables in service: free and fitting first, then by number. */
  rows: FreeTableOut[];
}

export interface ReleasedOut {
  /** How many unconfirmed reservations were released. */
  released: number;
}

export interface ReservationDetailOut {
  /** The reservation's id. */
  id: string;
  /** The guest's customer card. */
  customer_id: string | null;
  /** The guest's name; empty once the customer's data was erased. */
  guest_name: string;
  /** Phone, in international format. */
  guest_phone: string | null;
  /** Email. */
  guest_email: string | null;
  /** The day. */
  date: string;
  /** The time, on the business's clock. */
  time: string;
  /** When the table is free again, on the business's clock. */
  end_time: string;
  /** Its day ready to say, in the caller's language (e.g. martes, 5 de marzo de 2030). */
  date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock (e.g. 9:30 PM, 21:30). */
  time_label: string;
  /** How long the table is kept, in minutes. */
  duration_minutes: number;
  /** How many guests come. */
  party_size: number;
  /** The table, if it has one. */
  table_id: string | null;
  /** The table as it is read: «5 (Terrace)»; empty without one. */
  table_label: string;
  /** The table's seats. */
  table_capacity: number | null;
  /** pending, confirmed, seated, completed, cancelled or no_show. */
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
  /** How it was booked. */
  source: 'phone' | 'in_person' | 'waitlist' | 'whatsapp' | 'online';
  /** How it was booked, in the caller's language (e.g. Teléfono). */
  source_label: string;
  /** The guest's notes. */
  notes: string;
  /** The restaurant's internal notes. */
  internal_notes: string;
  /** Why it was cancelled («unconfirmed» = released unconfirmed). */
  cancellation_reason: string;
  /** When it was confirmed. */
  confirmed_at: string | null;
  /** When it was seated. */
  seated_at: string | null;
  /** When it was completed. */
  completed_at: string | null;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** When it was marked a no-show. */
  no_show_at: string | null;
  /** The check of Tables its party was seated with. */
  table_session_id: string | null;
  /** The waitlist entry it was converted from. */
  waitlist_entry_id: string | null;
  /** When it was taken. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** The words it is named by, in the caller's language, as the book's screens say it: «Ana García · 15 oct 2026 · 21:00». */
  label: string;
}

export interface ReservationIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The guest's customer card (an id of Customers). */
  customer_id?: string | null;
  /** The guest's customer card by name, phone or email, when its id is not known. */
  customer?: string | null;
  /** The guest's name as the staff say it at the door; empty takes the customer card's. */
  guest_name?: string;
  /** The guest's phone as typed; with no customer chosen, the live card with this number is used, or one is created with the guest's name. Alone, it names the guest by that card; with none, ask the guest's name (a guest booking herself online or by WhatsApp is booked under her phone). Needed unless the restaurant turned it off, when no customer card with a phone is chosen: ask for it. */
  guest_phone?: string;
  /** The guest's email. */
  guest_email?: string;
  /** The day, YYYY-MM-DD on the business's calendar. */
  date: string;
  /** The time, HH:MM on the business's clock. */
  time: string;
  /** How many guests come. */
  party_size: number;
  /** How long the table is kept, in minutes; empty = the book's default (120). */
  duration_minutes?: number | null;
  /** The table to book (an id of Tables). */
  table_id?: string | null;
  /** The table's number, e.g. «5», when its id is not known. */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** How it was booked: phone, in_person, whatsapp or online (the last two keep the minimum notice). */
  source?: 'phone' | 'in_person' | 'whatsapp' | 'online';
  /** The guest's notes (an occasion, a high chair). */
  notes?: string;
  /** The restaurant's own notes, never shown to the guest. */
  internal_notes?: string;
  /** True books a slot already full, knowingly: after a reservation.no_capacity refusal of a booking by phone or in person, ask and send it again with this. Never for online or WhatsApp bookings. */
  overbook?: boolean;
}

export interface ReservationListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the guest's name (or phone or email, for whoever sees them): searches the whole book. */
  search?: string | null;
  /** First day, YYYY-MM-DD (included). */
  date_from?: string | null;
  /** Last day, YYYY-MM-DD (included). */
  date_to?: string | null;
  /** Only the reservations in this status. */
  status?: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show' | null;
  /** True: only the ones still to come that can be changed or cancelled: pending or confirmed, and not past their time by more than the book's no-show window. */
  upcoming?: boolean;
  /** Only the reservations of this table. */
  table_id?: string | null;
  /** Only the reservations of this customer's card. */
  customer_id?: string | null;
  /** Part of the guest's name (the column filter). */
  guest_name?: string | null;
  /** Part of the guest's phone (the column filter). */
  guest_phone?: string | null;
  /** Part of the time, e.g. «21» (the column filter). */
  time?: string | null;
  /** At least this many guests. */
  party_size_from?: number | null;
  /** At most this many guests. */
  party_size_to?: number | null;
  /** Order (starts_at = day and time); a leading '-' reverses it. */
  sort?: 'starts_at' | '-starts_at' | 'time' | '-time' | 'guest_name' | '-guest_name' | 'party_size' | '-party_size' | 'table' | '-table' | 'status' | '-status' | 'created_at' | '-created_at';
}

export interface ReservationOut {
  /** The reservation's id. */
  id: string;
  /** The guest's customer card. */
  customer_id: string | null;
  /** The guest's name; empty once the customer's data was erased. */
  guest_name: string;
  /** Phone, in international format. */
  guest_phone: string | null;
  /** Email. */
  guest_email: string | null;
  /** The day. */
  date: string;
  /** The time, on the business's clock. */
  time: string;
  /** When the table is free again, on the business's clock. */
  end_time: string;
  /** Its day ready to say, in the caller's language (e.g. martes, 5 de marzo de 2030). */
  date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock (e.g. 9:30 PM, 21:30). */
  time_label: string;
  /** How long the table is kept, in minutes. */
  duration_minutes: number;
  /** How many guests come. */
  party_size: number;
  /** The table, if it has one. */
  table_id: string | null;
  /** The table as it is read: «5 (Terrace)»; empty without one. */
  table_label: string;
  /** The table's seats. */
  table_capacity: number | null;
  /** pending, confirmed, seated, completed, cancelled or no_show. */
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
  /** How it was booked. */
  source: 'phone' | 'in_person' | 'waitlist' | 'whatsapp' | 'online';
  /** How it was booked, in the caller's language (e.g. Teléfono). */
  source_label: string;
  /** The guest's notes. */
  notes: string;
  /** The restaurant's internal notes. */
  internal_notes: string;
  /** Why it was cancelled («unconfirmed» = released unconfirmed). */
  cancellation_reason: string;
  /** When it was confirmed. */
  confirmed_at: string | null;
  /** When it was seated. */
  seated_at: string | null;
  /** When it was completed. */
  completed_at: string | null;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** When it was marked a no-show. */
  no_show_at: string | null;
  /** The check of Tables its party was seated with. */
  table_session_id: string | null;
  /** The waitlist entry it was converted from. */
  waitlist_entry_id: string | null;
  /** When it was taken. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
}

export interface ReservationPage {
  /** The rows of this page. */
  rows: ReservationOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface ReservationPatchIn {
  /** The reservation's id. */
  id?: string | null;
  /** The guest's name (or phone, for whoever sees it), when the id is not known («Ana», «600 111 222»). */
  guest?: string | null;
  /** The reservation's day, YYYY-MM-DD, to tell it apart when the guest has several. */
  day?: string | null;
  /** The guest's new name. */
  guest_name?: string | null;
  /** The guest's new phone. */
  guest_phone?: string | null;
  /** The guest's new email. */
  guest_email?: string | null;
  /** The new day, YYYY-MM-DD. */
  date?: string | null;
  /** The new time, HH:MM. */
  time?: string | null;
  /** The new number of guests. */
  party_size?: number | null;
  /** The new duration, in minutes. */
  duration_minutes?: number | null;
  /** The new table (an id of Tables). */
  table_id?: string | null;
  /** The new table's number, e.g. «5». */
  table?: string | null;
  /** The table's zone, when the same number is in several zones. */
  zone?: string | null;
  /** True leaves the reservation without a table. */
  no_table?: boolean;
  /** The guest's new notes. */
  notes?: string | null;
  /** The restaurant's new internal notes. */
  internal_notes?: string | null;
  /** True books a slot already full, knowingly: after a reservation.no_capacity refusal of a booking by phone or in person, ask and send it again with this. Never for online or WhatsApp bookings. */
  overbook?: boolean;
  /** Only for a channel acting for the guest herself (WhatsApp): her customer card. The reservation must be hers; the table, the internal notes and booking anyway stay the restaurant's, and her own booking rules apply. */
  on_behalf_of?: string | null;
}

export interface ReservationRefIn {
  /** The reservation's id. */
  id?: string | null;
  /** The guest's name (or phone, for whoever sees it), when the id is not known («Ana», «600 111 222»). */
  guest?: string | null;
  /** The reservation's day, YYYY-MM-DD, to tell it apart when the guest has several. */
  day?: string | null;
}

export interface ReservationSeatedOut {
  /** The reservation's id. */
  id: string;
  /** The guest's customer card. */
  customer_id: string | null;
  /** The guest's name; empty once the customer's data was erased. */
  guest_name: string;
  /** Phone, in international format. */
  guest_phone: string | null;
  /** Email. */
  guest_email: string | null;
  /** The day. */
  date: string;
  /** The time, on the business's clock. */
  time: string;
  /** When the table is free again, on the business's clock. */
  end_time: string;
  /** Its day ready to say, in the caller's language (e.g. martes, 5 de marzo de 2030). */
  date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock (e.g. 9:30 PM, 21:30). */
  time_label: string;
  /** How long the table is kept, in minutes. */
  duration_minutes: number;
  /** How many guests come. */
  party_size: number;
  /** The table, if it has one. */
  table_id: string | null;
  /** The table as it is read: «5 (Terrace)»; empty without one. */
  table_label: string;
  /** The table's seats. */
  table_capacity: number | null;
  /** pending, confirmed, seated, completed, cancelled or no_show. */
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled' | 'no_show';
  /** How it was booked. */
  source: 'phone' | 'in_person' | 'waitlist' | 'whatsapp' | 'online';
  /** How it was booked, in the caller's language (e.g. Teléfono). */
  source_label: string;
  /** The guest's notes. */
  notes: string;
  /** The restaurant's internal notes. */
  internal_notes: string;
  /** Why it was cancelled («unconfirmed» = released unconfirmed). */
  cancellation_reason: string;
  /** When it was confirmed. */
  confirmed_at: string | null;
  /** When it was seated. */
  seated_at: string | null;
  /** When it was completed. */
  completed_at: string | null;
  /** When it was cancelled. */
  cancelled_at: string | null;
  /** When it was marked a no-show. */
  no_show_at: string | null;
  /** The check of Tables its party was seated with. */
  table_session_id: string | null;
  /** The waitlist entry it was converted from. */
  waitlist_entry_id: string | null;
  /** When it was taken. */
  created_at: string;
  /** When it last changed. */
  updated_at: string;
  /** Whether the party's check is open at the reservation's table; false without a table, or when the party had already sat down from the floor plan and left. */
  check_open: boolean;
}

export interface SettingsIn {
  /** The fewest guests a reservation takes. */
  min_party_size?: number | null;
  /** The most guests a reservation takes. */
  max_party_size?: number | null;
  /** Hours of notice a guest booking herself (online, WhatsApp) must give. */
  min_advance_hours?: number | null;
  /** How many days ahead a guest booking herself (online, WhatsApp) may book; the staff are not bound. */
  max_advance_days?: number | null;
  /** How long a reservation keeps its table. */
  default_duration_minutes?: number | null;
  /** True: every new reservation is born confirmed. */
  auto_confirm?: boolean | null;
  /** True: every reservation needs a phone. */
  require_phone?: boolean | null;
  /** True: every reservation needs an email. */
  require_email?: boolean | null;
  /** Minutes after its time an unconfirmed reservation is released. */
  no_show_window_minutes?: number | null;
}

export interface SettingsOut {
  /** The fewest guests a reservation takes. */
  min_party_size: number;
  /** The most guests a reservation takes. */
  max_party_size: number;
  /** Hours of notice for the guest booking herself. */
  min_advance_hours: number;
  /** How many days ahead a guest booking herself (online, WhatsApp) may book; the staff are not bound. */
  max_advance_days: number;
  /** How long a reservation keeps its table. */
  default_duration_minutes: number;
  /** Every new reservation is born confirmed. */
  auto_confirm: boolean;
  /** Every reservation needs a phone. */
  require_phone: boolean;
  /** Every reservation needs an email. */
  require_email: boolean;
  /** Minutes after its time an unconfirmed reservation is released. */
  no_show_window_minutes: number;
  /** The business's time zone. */
  timezone: string;
}

export interface SlotLoadOut {
  /** The slot's id. */
  id: string;
  /** The slot starts. */
  start_time: string;
  /** The slot ends (excluded). */
  end_time: string;
  /** How many reservations fit. */
  max_reservations: number;
  /** How many guests fit; empty = not limited. */
  max_covers: number | null;
  /** Live reservations in it (not cancelled nor no-show). */
  reserved: number;
  /** Their guests. */
  covers: number;
  /** Reservations left. */
  available: number;
  /** True when nothing more fits. */
  full: boolean;
  /** False when the slot starts with the business closed (Schedules). */
  in_hours: boolean;
}

export interface SpanOut {
  /** The business opens (wall clock, no zone). */
  start: string;
  /** The business closes (wall clock, no zone). */
  end: string;
}

export interface TablesIn {
  /** The day, YYYY-MM-DD. */
  date: string;
  /** The time, HH:MM. */
  time: string;
  /** How long, in minutes; empty = the book's default. */
  duration_minutes?: number | null;
  /** How many guests: the tables that fit them come first. */
  party_size?: number | null;
  /** A reservation being changed, which does not count against its table. */
  exclude_id?: string | null;
  /** Part of the table's number, name or zone. */
  search?: string | null;
}

export interface TimeSlotDetailOut {
  /** The slot's id. */
  id: string;
  /** 0 = Monday … 6 = Sunday. */
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** From. */
  start_time: string;
  /** To (excluded). */
  end_time: string;
  /** How many reservations fit. */
  max_reservations: number;
  /** How many guests fit; empty = not limited. */
  max_covers: number | null;
  /** The words it is named by, in the caller's language, as the book's screens say it: «Jueves · 20:00–23:30». */
  label: string;
}

export interface TimeSlotIn {
  /** The weekday: 0 = Monday … 6 = Sunday. */
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** From, HH:MM. */
  start_time: string;
  /** To, HH:MM (excluded), the same day. */
  end_time: string;
  /** How many reservations fit in it. */
  max_reservations?: number;
  /** How many guests fit in it; empty = only the reservations count. */
  max_covers?: number | null;
}

export interface TimeSlotListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Only the slots of this weekday (0 = Monday … 6 = Sunday). */
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** Order; a leading '-' reverses it. */
  sort?: 'day_of_week' | '-day_of_week' | 'start_time' | '-start_time' | 'end_time' | '-end_time' | 'max_reservations' | '-max_reservations';
}

export interface TimeSlotOut {
  /** The slot's id. */
  id: string;
  /** 0 = Monday … 6 = Sunday. */
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  /** From. */
  start_time: string;
  /** To (excluded). */
  end_time: string;
  /** How many reservations fit. */
  max_reservations: number;
  /** How many guests fit; empty = not limited. */
  max_covers: number | null;
}

export interface TimeSlotPage {
  /** The rows of this page. */
  rows: TimeSlotOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface TimeSlotRefIn {
  /** The slot's id. */
  id?: string | null;
  /** Its weekday, when the id is not known. */
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** Its start, HH:MM, with its weekday. */
  start_time?: string | null;
}

export interface WaitlistConvertIn {
  /** The entry's id. */
  id?: string | null;
  /** The guest's name (or phone, for whoever sees it), when the id is not known. */
  guest?: string | null;
  /** The entry's day, to tell it apart when the guest waits for several. */
  day?: string | null;
  /** True converts it into a slot already full, knowingly (after a reservation.no_capacity refusal). */
  overbook?: boolean;
}

export interface WaitlistDetailOut {
  /** The entry's id. */
  id: string;
  /** The guest's customer card. */
  customer_id: string | null;
  /** The guest's name; empty once the customer's data was erased. */
  guest_name: string;
  /** Phone, in international format. */
  guest_phone: string | null;
  /** Email. */
  guest_email: string | null;
  /** The day they want. */
  date: string;
  /** The time they would like. */
  preferred_time: string;
  /** How many guests. */
  party_size: number;
  /** Notes. */
  notes: string;
  /** True once the guest has been called. */
  is_contacted: boolean;
  /** When. */
  contacted_at: string | null;
  /** True once it became a reservation. */
  is_converted: boolean;
  /** The reservation it became. */
  reservation_id: string | null;
  /** When it was written down. */
  created_at: string;
  /** The words it is named by, in the caller's language, as the book's screens say it: «Luis Pérez · 15 oct 2026 · 21:00». */
  label: string;
}

export interface WaitlistIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The guest's customer card (an id of Customers). */
  customer_id?: string | null;
  /** The guest's customer card by name, phone or email. */
  customer?: string | null;
  /** The guest's name as the staff say it at the door; empty takes the customer card's. */
  guest_name?: string;
  /** The guest's phone as typed, beside the guest's name or card; with no customer chosen, the live card with this number is used, or one is created. */
  guest_phone?: string;
  /** The guest's email. */
  guest_email?: string;
  /** The day they want, YYYY-MM-DD. */
  date: string;
  /** The time they would like, HH:MM. */
  preferred_time: string;
  /** How many guests. */
  party_size: number;
  /** Notes. */
  notes?: string;
}

export interface WaitlistListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Part of the guest's name (or phone or email, for whoever sees them). */
  search?: string | null;
  /** From this day (included). */
  date_from?: string | null;
  /** Until this day (included). */
  date_to?: string | null;
  /** Only the contacted (true) or not contacted (false). */
  is_contacted?: boolean | null;
  /** Only the converted (true) or still waiting (false). */
  is_converted?: boolean | null;
  /** Part of the guest's name (the column filter). */
  guest_name?: string | null;
  /** Part of the guest's phone (the column filter). */
  guest_phone?: string | null;
  /** Order (position = day, preferred time and arrival); a leading '-' reverses it. */
  sort?: 'position' | 'date' | '-date' | 'preferred_time' | '-preferred_time' | 'guest_name' | '-guest_name' | 'party_size' | '-party_size' | 'is_contacted' | '-is_contacted';
}

export interface WaitlistOut {
  /** The entry's id. */
  id: string;
  /** The guest's customer card. */
  customer_id: string | null;
  /** The guest's name; empty once the customer's data was erased. */
  guest_name: string;
  /** Phone, in international format. */
  guest_phone: string | null;
  /** Email. */
  guest_email: string | null;
  /** The day they want. */
  date: string;
  /** The time they would like. */
  preferred_time: string;
  /** How many guests. */
  party_size: number;
  /** Notes. */
  notes: string;
  /** True once the guest has been called. */
  is_contacted: boolean;
  /** When. */
  contacted_at: string | null;
  /** True once it became a reservation. */
  is_converted: boolean;
  /** The reservation it became. */
  reservation_id: string | null;
  /** When it was written down. */
  created_at: string;
}

export interface WaitlistPage {
  /** The rows of this page. */
  rows: WaitlistOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface WaitlistPatchIn {
  /** The entry's id. */
  id?: string | null;
  /** The guest's name (or phone, for whoever sees it), when the id is not known. */
  guest?: string | null;
  /** The entry's day, to tell it apart when the guest waits for several. */
  day?: string | null;
  /** True once the guest has been called. */
  is_contacted?: boolean | null;
  /** New notes. */
  notes?: string | null;
}

export interface WaitlistRefIn {
  /** The entry's id. */
  id?: string | null;
  /** The guest's name (or phone, for whoever sees it), when the id is not known. */
  guest?: string | null;
  /** The entry's day, to tell it apart when the guest waits for several. */
  day?: string | null;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reservation.availability.day': { input: DayIn; output: DayOut };
    'reservation.availability.tables': { input: TablesIn; output: FreeTablesOut };
    'reservation.blocked_date.create': { input: BlockedDateIn; output: BlockedDateOut };
    'reservation.blocked_date.delete': { input: BlockedDateRefIn; output: DeletedOut };
    'reservation.blocked_date.get': { input: BlockedDateRefIn; output: BlockedDateDetailOut };
    'reservation.blocked_date.list': { input: BlockedDateListIn; output: BlockedDatePage };
    'reservation.reservation.cancel': { input: CancelIn; output: ReservationOut };
    'reservation.reservation.complete': { input: ReservationRefIn; output: ReservationOut };
    'reservation.reservation.confirm': { input: ReservationRefIn; output: ReservationOut };
    /** Take a reservation: the guest (a customer card, or a name and phone), the day, the time and how many come. Optionally the table, how long it is kept, the source and notes. Every reservation needs the guest's phone unless the restaurant turned that off (require_phone of reservation.settings.get), and an email only when it turned that on (require_email); those of the chosen customer card count. When neither the request nor the card gives one that is needed, ask the guest's before offering the booking: without it the booking is refused. */
    'reservation.reservation.create': { input: ReservationIn; output: ReservationOut };
    /** Deletes a reservation from the book for good (by id, or by its guest and day); its table is freed. Cancelling it (reservation.reservation.cancel) keeps it in the book with its reason. */
    'reservation.reservation.delete': { input: ReservationRefIn; output: DeletedOut };
    'reservation.reservation.get': { input: ReservationRefIn; output: ReservationDetailOut };
    'reservation.reservation.list': { input: ReservationListIn; output: ReservationPage };
    'reservation.reservation.no_show': { input: ReservationRefIn; output: ReservationOut };
    'reservation.reservation.release_unconfirmed': { input: Record<string, never>; output: ReleasedOut };
    'reservation.reservation.seat': { input: ReservationRefIn; output: ReservationSeatedOut };
    'reservation.reservation.update': { input: ReservationPatchIn; output: ReservationOut };
    'reservation.settings.get': { input: Record<string, never>; output: SettingsOut };
    'reservation.settings.update': { input: SettingsIn; output: SettingsOut };
    'reservation.time_slot.create': { input: TimeSlotIn; output: TimeSlotOut };
    'reservation.time_slot.delete': { input: TimeSlotRefIn; output: DeletedOut };
    'reservation.time_slot.get': { input: TimeSlotRefIn; output: TimeSlotDetailOut };
    'reservation.time_slot.list': { input: TimeSlotListIn; output: TimeSlotPage };
    'reservation.waitlist.convert': { input: WaitlistConvertIn; output: ConvertedOut };
    'reservation.waitlist.create': { input: WaitlistIn; output: WaitlistOut };
    'reservation.waitlist.delete': { input: WaitlistRefIn; output: DeletedOut };
    'reservation.waitlist.get': { input: WaitlistRefIn; output: WaitlistDetailOut };
    'reservation.waitlist.list': { input: WaitlistListIn; output: WaitlistPage };
    'reservation.waitlist.update': { input: WaitlistPatchIn; output: WaitlistOut };
  }
}
