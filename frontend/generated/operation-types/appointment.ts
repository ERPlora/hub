// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AppointmentCreateIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** The services, in order (e.g. a cut then a colour), each by its id or its name. */
  services: ServiceRefIn[];
  /** The professional's id (a staff member). */
  staff_id?: string | null;
  /** The professional's name (e.g. Ana). */
  staff?: string | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start: string;
  /** How many minutes it lasts; empty = the sum of its services (each the professional's own length if set). */
  duration_minutes?: number | null;
  /** Notes the customer may see (e.g. bring the colour reference). */
  notes?: string;
  /** Notes for the team only (allergies, the colour formula). */
  internal_notes?: string;
  /** How it was booked: counter or phone (the team), online or whatsapp (the customer herself). */
  source?: 'counter' | 'phone' | 'online' | 'whatsapp';
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface AppointmentListIn {
  /** First business day (YYYY-MM-DD). */
  date_from: string;
  /** Last business day (included; at most 62 days on); empty = the first. */
  date_to?: string | null;
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip. */
  offset?: number;
  /** Only this professional's appointments. */
  staff_id?: string | null;
  /** Only this professional's appointments, by name. */
  staff?: string | null;
  /** True: only the appointments without a professional. */
  unassigned?: boolean | null;
  /** Only this customer's appointments. */
  customer_id?: string | null;
  /** Only this status. */
  status?: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show' | null;
  /** Text in the number, the customer's name or a service. */
  search?: string;
  /** Order: start (default), number, customer, professional, status. */
  sort?: 'start' | '-start' | 'number' | '-number' | 'customer_name' | '-customer_name' | 'staff_name' | '-staff_name' | 'status' | '-status';
}

export interface AppointmentOut {
  id: string;
  number: string;
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Empty = unassigned (its professional left). */
  staff_id: string | null;
  /** Empty while unassigned. */
  staff_name: string;
  /** On the business's clock. */
  start: string;
  end: string;
  duration_minutes: number;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** Its status as the screens name it, in the language of the request. */
  status_label: string;
  source: 'counter' | 'phone' | 'online' | 'whatsapp';
  services: LineOut[];
  /** The services' names, joined. */
  service_names: string;
  /** The sum of its services' prices, in cents. */
  total: number;
  booked_by_customer: boolean;
  /** The sale that charged it; empty = not charged. */
  sale_id: string | null;
  /** The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it. */
  order_id: string | null;
  recurring_id: string | null;
  /** How the repeating appointment it comes from stands: active, paused, finished (no dates left) or deleted (it no longer exists: only its appointments are kept); empty = it comes from none. */
  recurring_state: 'active' | 'paused' | 'finished' | 'deleted' | null;
  occurrence_date: string | null;
  /** Phone, in international format. */
  customer_phone: string | null;
  /** Email. */
  customer_email: string | null;
  notes: string;
  internal_notes: string;
  cancelled_at: string | null;
  cancellation_reason: string;
  cancelled_by_customer: boolean;
  charged_at: string | null;
  created_at: string;
  updated_at: string;
  /** Its day ready to say, in the caller's language on the business's clock (e.g. martes, 5 de marzo de 2030). */
  start_date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock (e.g. 10:30 AM, 10:30). */
  start_time_label: string;
  /** The words a card names it by, in the caller's language: its customer, day, hour and professional. */
  label: string;
}

export interface AppointmentPage {
  /** The rows of this page. */
  rows: AppointmentRow[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
  /** The business's time zone: every time is on its clock. */
  timezone: string;
}

export interface AppointmentRefIn {
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
}

/** An appointment as the agenda lists it: no contact and no notes. */
export interface AppointmentRow {
  id: string;
  number: string;
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Empty = unassigned (its professional left). */
  staff_id: string | null;
  /** Empty while unassigned. */
  staff_name: string;
  /** On the business's clock. */
  start: string;
  end: string;
  duration_minutes: number;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** Its status as the screens name it, in the language of the request. */
  status_label: string;
  source: 'counter' | 'phone' | 'online' | 'whatsapp';
  services: LineOut[];
  /** The services' names, joined. */
  service_names: string;
  /** The sum of its services' prices, in cents. */
  total: number;
  booked_by_customer: boolean;
  /** The sale that charged it; empty = not charged. */
  sale_id: string | null;
  /** The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it. */
  order_id: string | null;
  recurring_id: string | null;
  /** How the repeating appointment it comes from stands: active, paused, finished (no dates left) or deleted (it no longer exists: only its appointments are kept); empty = it comes from none. */
  recurring_state: 'active' | 'paused' | 'finished' | 'deleted' | null;
  occurrence_date: string | null;
}

export interface AppointmentsOut {
  rows: AppointmentOut[];
}

export interface BlockedTimeCreateIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** What it is (e.g. Training, Holiday). */
  title: string;
  /** What it is: break, lunch, meeting, maintenance or other (holiday and vacation are kept for the assistant). */
  block_type?: 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other';
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start: string;
  /** When it ends (a whole day: its last day). */
  end: string;
  /** True: whole days, from the start's day to the end's day. */
  all_day?: boolean;
  /** Only this professional; empty = the whole business. */
  staff_id?: string | null;
  /** Only this professional, by name. */
  staff?: string | null;
  /** Why (optional). */
  reason?: string;
  /** Its repetition: without it, the block is one. */
  repeat?: BlockedTimeRepeatIn | null;
}

export interface BlockedTimeDeleteIn {
  /** The blocked period's id. */
  id: string;
  /** One date only, or that one and all that follow it in its repetition. */
  scope?: 'one' | 'following';
}

export interface BlockedTimeListIn {
  /** First business day (YYYY-MM-DD). */
  date_from: string;
  /** Last business day (included; at most 62 days on); empty = the first. */
  date_to?: string | null;
  /** How many rows (1 to 100). */
  limit?: number;
  /** How many rows to skip. */
  offset?: number;
  /** This professional's blocks and the whole business's. */
  staff_id?: string | null;
}

export interface BlockedTimeOut {
  id: string;
  title: string;
  block_type: 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other';
  start: string;
  end: string;
  all_day: boolean;
  staff_id: string | null;
  staff_name: string;
  reason: string;
  /** Its repetition; empty when the block is one. */
  series_id: string | null;
  /** How it repeats; empty when the block is one. */
  repeat: BlockedTimeRepeatOut | null;
}

export interface BlockedTimePage {
  /** The rows of this page. */
  rows: BlockedTimeOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface BlockedTimeRepeatIn {
  /** How often it repeats. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** Its last day (included). */
  until: string;
}

export interface BlockedTimeRepeatOut {
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  until: string;
}

export interface BlockedTimeUpdateIn {
  /** The blocked period's id. */
  id: string;
  title?: string | null;
  block_type?: 'holiday' | 'vacation' | 'break' | 'lunch' | 'meeting' | 'maintenance' | 'other' | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start?: string | null;
  /** When it ends (a whole day: its last day). */
  end?: string | null;
  all_day?: boolean | null;
  /** Only this professional; empty = the whole business. */
  staff_id?: string | null;
  /** Only this professional, by name. */
  staff?: string | null;
  /** Why (optional). */
  reason?: string | null;
  /** One date only, or that one and all that follow it in its repetition. */
  scope?: 'one' | 'following';
  /** The repetition from that date on: only with the scope «following». */
  repeat?: BlockedTimeRepeatIn | null;
}

export interface BulkCreateIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** The services, in order (e.g. a cut then a colour), each by its id or its name. */
  services: ServiceRefIn[];
  /** The professional's id. */
  staff_id?: string | null;
  /** The professional's name. */
  staff?: string | null;
  /** Every start to book (1 to 50), as in a single booking. */
  starts: string[];
  /** How many minutes it lasts; empty = the sum of its services (each the professional's own length if set). */
  duration_minutes?: number | null;
  /** Notes the customer may see, on every appointment. */
  notes?: string;
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface BulkDeleteIn {
  /** The appointments to delete. */
  ids: string[];
}

export interface BulkDeletedOut {
  deleted: string[];
}

export interface CancelIn {
  /** True when the customer herself asks (WhatsApp, online): her ownership and the policy apply. */
  on_behalf_of_customer?: boolean;
  /** The customer asking (with on_behalf_of_customer). */
  customer_id?: string | null;
  /** The customer asking, by name, phone or email. */
  customer?: string | null;
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** Why it is cancelled (optional; kept in its history). */
  reason?: string;
}

export interface ChargeOut {
  appointment_id: string;
  /** The check opened in the till (Sales). */
  order_id: string;
  /** The check's title in the till's open checks. */
  label: string;
}

export interface CheckIn {
  /** The services' ids, in order. */
  service_ids?: string[] | null;
  /** The services' names, in order (e.g. Haircut). */
  services?: string[] | null;
  /** The length when no services are said. */
  duration_minutes?: number | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start: string;
  /** The professional's id; empty = the business alone. */
  staff_id?: string | null;
  /** The professional's name. */
  staff?: string | null;
  /** An appointment being moved: its own time does not count, and its services count even if archived. */
  exclude_id?: string | null;
  /** True when the customer books. */
  for_customer?: boolean;
}

export interface CheckOut {
  available: boolean;
  /** Why not: invalid_start, in_past, too_soon, too_far, outside_schedule, outside_staff_hours, blocked or overlap. */
  code: string | null;
  message: string;
  /** The professional's appointments it overlaps. */
  conflicts: ConflictOut[];
}

export interface ConflictOut {
  id: string;
  number: string;
  customer_name: string;
  start: string;
  end: string;
}

export interface CountForServiceIn {
  /** The service's id. */
  service_id?: string | null;
  /** The service's name, when its id is not known (e.g. Haircut). */
  service?: string | null;
}

export interface CountOut {
  count: number;
  /** The first one's start; empty when there is none. */
  earliest: string | null;
}

export interface DeletedOut {
  id: string;
}

export interface ForCustomerIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** True: only the ones still to come that can be moved or cancelled (pending or confirmed, not over yet), the next one first. */
  upcoming?: boolean;
  /** How many appointments (1 to 100). */
  limit?: number;
  /** How many to skip. */
  offset?: number;
}

export interface HistoryIn {
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** How many lines to return (1 to 100). */
  limit?: number;
  /** How many lines to skip. */
  offset?: number;
}

export interface HistoryOut {
  id: string;
  action: 'created' | 'confirmed' | 'started' | 'completed' | 'cancelled' | 'no_show' | 'rescheduled' | 'staff_changed' | 'service_changed' | 'unassigned' | 'charged' | 'uncharged' | 'deleted' | 'restored';
  at: string;
  /** Who did it: a person's name, an API key's or the platform's own mark. */
  actor: string;
  by_customer: boolean;
  /** No person did it (actor): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
  reason: string;
  old_value: Record<string, unknown>;
  new_value: Record<string, unknown>;
}

export interface HistoryPage {
  /** The rows of this page. */
  rows: HistoryOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface LaneOut {
  staff_id: string;
  name: string;
  color: string;
  /** False: no longer bookable (kept while it has appointments). */
  takes_bookings: boolean;
}

export interface LanesIn {
  /** First business day (YYYY-MM-DD). */
  date_from: string;
  /** Last business day (included; at most 62 days on); empty = the first. */
  date_to?: string | null;
}

export interface LanesOut {
  rows: LaneOut[];
  /** Appointments without a professional in the range. */
  unassigned: number;
  /** The caller's own staff record, if linked. */
  own_staff_id: string | null;
  /** False: the caller sees their own agenda only. */
  sees_everyone: boolean;
  timezone: string;
}

export interface LineOut {
  service_id: string;
  /** The service's name when it was booked. */
  name: string;
  /** Its price when it was booked, in cents. */
  price: number;
  duration_minutes: number;
}

export interface MaterializeIn {
  /** The repeating appointment's id. */
  id: string;
  /** Book from this date (the next_from of a previous run). */
  from_date?: string | null;
  /** Book up to this date (the to of a previous run). */
  to_date?: string | null;
}

export interface MaterializeOut {
  recurring: RecurringOut;
  booked: number;
  /** The first date this run booked; empty when it booked none. */
  first_booked: string | null;
  /** The last date this run booked; empty when it booked none. */
  last_booked: string | null;
  already_booked: number;
  skipped: SkippedOut[];
  /** Run again from this date to book the rest of the window. */
  next_from: string | null;
  /** The last date of the booking window, up to which this run looked: not the series' last date nor the last one booked (last_booked). */
  to: string;
  /** Nothing to book yet: the series' next date beyond the window. */
  upcoming_date: string | null;
}

export interface NoticeOut {
  /** booked: the customer booked it herself; cancelled: she cancelled it herself. */
  kind: 'booked' | 'cancelled';
  /** When she did it. */
  at: string;
  id: string;
  number: string;
  /** Empty once the customer's data was erased. */
  customer_name: string;
  service_names: string;
  staff_name: string;
  start: string;
  /** Its day ready to say, in the caller's language. */
  start_date_label: string;
  /** Its hour ready to say, in the caller's language on the business's clock. */
  start_time_label: string;
}

export interface NoticesIn {
  /** Only what happened from this instant on; empty = the last 24 hours. */
  since?: string | null;
  /** How many notices, the newest first (1 to 50). */
  limit?: number;
}

export interface NoticesOut {
  /** The notices, the newest first. */
  rows: NoticeOut[];
}

export interface PageIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
}

export interface RecurringCreateIn {
  /** The customer's card id. */
  customer_id?: string | null;
  /** The customer as a person says it: her name or a part of it, her phone or her email. */
  customer?: string | null;
  /** From when it repeats (YYYY-MM-DD). */
  start_date: string;
  /** daily, weekly, biweekly (every two weeks) or monthly. */
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  /** Weekly and biweekly: the weekday, Monday = 0; empty = the start date's. */
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** The wall-clock time each appointment starts (HH:MM). */
  time: string;
  /** How many minutes it lasts; empty = the sum of its services (each the professional's own length if set). */
  duration_minutes?: number | null;
  /** Its last possible date (included); empty = no end. */
  end_date?: string | null;
  /** How many appointments in all; empty = no limit. */
  max_occurrences?: number | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** The services, in order (e.g. a cut then a colour), each by its id or its name. */
  services: ServiceRefIn[];
  /** The professional's id. */
  staff_id?: string | null;
  /** The professional's name. */
  staff?: string | null;
}

export interface RecurringDeletedOut {
  id: string;
}

export interface RecurringDetailOut {
  id: string;
  customer_id: string;
  customer_name: string;
  staff_id: string | null;
  /** Empty while it has no professional. */
  staff_name: string;
  services: RecurringLineOut[];
  service_names: string;
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  time: string;
  duration_minutes: number;
  start_date: string;
  end_date: string | null;
  max_occurrences: number | null;
  /** When it ends, in the reader's words («After 6 appointments», its last day, «No end»). */
  ends: string;
  is_active: boolean;
  split_from_id: string | null;
  created_at: string;
  /** Its next date from today; empty when it has none left. */
  next_date: string | null;
  /** Booked appointments an edit from the date asked on (today by default) would change. */
  upcoming: number;
  /** Appointments from that date on an edit leaves alone because they are charged. */
  charged: number;
  /** The same, because their check is open at the till. */
  open_check: number;
  /** The same, because they are in progress or completed. */
  started: number;
  /** How a person names it, as the series list titles one: its customer and how it repeats. */
  label: string;
}

export interface RecurringGetIn {
  /** The repeating appointment's id. */
  id: string;
  /** An edit would apply from this date: how many appointments it reaches. */
  from_date?: string | null;
}

export interface RecurringLineOut {
  service_id: string;
  name: string;
}

export interface RecurringListIn {
  /** How many rows to return (1 to 100). */
  limit?: number;
  /** How many rows to skip, to read the next pages. */
  offset?: number;
  /** Text in the customer's, a service's or the professional's name. */
  search?: string;
  /** Only the active (true) or the paused (false) ones. */
  is_active?: boolean | null;
  /** Only this repetition. */
  frequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly' | null;
  /** Only this professional's. */
  staff_id?: string | null;
  /** Order. */
  sort?: 'customer_name' | '-customer_name' | 'staff_name' | '-staff_name' | 'start_date' | '-start_date' | 'time' | '-time';
}

export interface RecurringOut {
  id: string;
  customer_id: string;
  customer_name: string;
  staff_id: string | null;
  /** Empty while it has no professional. */
  staff_name: string;
  services: RecurringLineOut[];
  service_names: string;
  frequency: 'daily' | 'weekly' | 'biweekly' | 'monthly';
  day_of_week: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  time: string;
  duration_minutes: number;
  start_date: string;
  end_date: string | null;
  max_occurrences: number | null;
  /** When it ends, in the reader's words («After 6 appointments», its last day, «No end»). */
  ends: string;
  is_active: boolean;
  split_from_id: string | null;
  created_at: string;
}

export interface RecurringPage {
  /** The rows of this page. */
  rows: RecurringOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface RecurringRefIn {
  /** The repeating appointment's id. */
  id: string;
}

export interface RecurringUpdateIn {
  /** The repeating appointment's id. */
  id: string;
  /** The occurrence from which the change applies (this and all following). */
  from_date: string;
  /** The day that occurrence is taken to, when it changes day: the series repeats from it on. */
  moves_to?: string | null;
  /** The new repetition. */
  frequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly' | null;
  /** The new weekday, Monday = 0. */
  day_of_week?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | null;
  /** The new time. */
  time?: string | null;
  /** The new length. */
  duration_minutes?: number | null;
  /** The professional who takes it over. */
  staff_id?: string | null;
  /** The professional who takes it over, by name. */
  staff?: string | null;
  /** The new services. */
  services?: ServiceRefIn[] | null;
  /** The new last date. */
  end_date?: string | null;
  /** The new number of appointments. */
  max_occurrences?: number | null;
}

export interface RecurringUpdatedOut {
  /** The series from the date on (a new one when it was split). */
  recurring: RecurringOut;
  moved: number;
  /** Appointments that no longer fall on the pattern. */
  cancelled: number;
  /** Appointments left alone in all: charged, with their check open, in progress or completed. */
  locked: number;
  /** Of those left alone, how many are charged. */
  charged: number;
  /** Of those left alone, how many have their check open at the till. */
  open_check: number;
  /** Of those left alone, how many are in progress or completed. */
  started: number;
  /** Appointments that did not fit and keep their time. */
  skipped: SkippedOut[];
  /** New dates booked. */
  booked: number;
  /** New dates that could not be booked, with the reason. */
  not_booked: SkippedOut[];
  /** New dates are left to book from this one on: one run books at most 50. */
  next_from: string | null;
}

export interface RescheduleIn {
  /** True when the customer herself asks (WhatsApp, online): her ownership and the policy apply. */
  on_behalf_of_customer?: boolean;
  /** The customer asking (with on_behalf_of_customer). */
  customer_id?: string | null;
  /** The customer asking, by name, phone or email. */
  customer?: string | null;
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start?: string | null;
  /** The new length in minutes; empty keeps it. */
  duration_minutes?: number | null;
  /** The new professional's id; empty keeps the professional. */
  staff_id?: string | null;
  /** The new professional's name. */
  staff?: string | null;
  /** The new services; empty keeps them. */
  services?: ServiceRefIn[] | null;
  /** Why it moves (kept in its history). */
  reason?: string;
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface ServiceRefIn {
  /** The service's id. */
  service_id?: string | null;
  /** The service's name, when its id is not known (e.g. Haircut). */
  service?: string | null;
}

export interface SettingsIn {
  /** Minutes of a booking with no service length. */
  default_duration?: number | null;
  /** Minutes ahead the customer must book (the front desk books for now). */
  min_booking_notice?: number | null;
  /** Days ahead one may book (up to a year); 0 = no limit (a series then books 90 days). */
  max_advance_booking?: number | null;
  /** True: the front desk is warned and may book anyway; false: a hard block. */
  allow_overlapping?: boolean | null;
  /** The customer may cancel her appointment. */
  allow_customer_cancellation?: boolean | null;
  /** Hours before the start she may still cancel. */
  cancellation_notice_hours?: number | null;
  /** The calendar starts at this hour. */
  calendar_start_hour?: number | null;
  /** The calendar ends at this hour. */
  calendar_end_hour?: number | null;
  /** Minutes between free times. */
  slot_interval?: number | null;
  /** The customer's own bookings are born confirmed (false: pending, to review). */
  auto_confirm_online?: boolean | null;
  /** Once an appointment is charged at the till, it offers to book the next one with the same customer, services and professional. */
  offer_rebooking?: boolean | null;
}

export interface SettingsOut {
  default_duration: number;
  min_booking_notice: number;
  max_advance_booking: number;
  allow_overlapping: boolean;
  allow_customer_cancellation: boolean;
  cancellation_notice_hours: number;
  calendar_start_hour: number;
  calendar_end_hour: number;
  slot_interval: number;
  auto_confirm_online: boolean;
  offer_rebooking: boolean;
  timezone: string;
}

export interface SkippedOut {
  occurrence_date: string;
  code: string;
  message: string;
}

export interface SlotOut {
  start: string;
  end: string;
  /** Inside the minimum notice: only the front desk is offered it. */
  within_notice: boolean;
  /** The professionals free at that time. */
  staff_ids: string[];
}

export interface SlotsIn {
  /** The services' ids, in order. */
  service_ids?: string[] | null;
  /** The services' names, in order (e.g. Haircut). */
  services?: string[] | null;
  /** The length when no services are said. */
  duration_minutes?: number | null;
  /** The business day (YYYY-MM-DD). */
  date: string;
  /** Only this professional; empty = every one who can do it. */
  staff_id?: string | null;
  /** Only this professional, by name. */
  staff?: string | null;
  /** An appointment being moved: its own time does not count, and its services count even if archived. */
  exclude_id?: string | null;
  /** True when the customer books: the minimum notice applies and nothing overlaps. */
  for_customer?: boolean;
}

export interface SlotsOut {
  date: string;
  timezone: string;
  duration_minutes: number;
  /** The spans of the day the professional works, inside the calendar's hours: the opening hours, their shift and their time off; blocked time and appointments do not cut them. Empty: they do not work that day. Without a professional chosen, the business's opening hours. */
  windows: WindowOut[];
  slots: SlotOut[];
}

export interface UpdateIn {
  /** The appointment's id. */
  id?: string | null;
  /** The appointment's number (APT-YYYYMMDD-NNNN), when the id is not known. */
  number?: string | null;
  /** Notes the customer may see; empty clears them. */
  notes?: string | null;
  /** Notes for the team; empty clears them. */
  internal_notes?: string | null;
  /** The customer's phone on this appointment (saved as +34600111222); empty clears it. */
  customer_phone?: string | null;
  /** The customer's email on this appointment. */
  customer_email?: string | null;
  /** When it starts: the business's wall-clock date and time (2026-10-19 10:00), or an instant with its zone. */
  start?: string | null;
  /** The new length in minutes. */
  duration_minutes?: number | null;
  /** The new professional's id. */
  staff_id?: string | null;
  /** The new professional's name. */
  staff?: string | null;
  /** The new services. */
  services?: ServiceRefIn[] | null;
  /** True only after the person saw the overlapping appointments and chose to book anyway (front desk only). */
  confirm_overlap?: boolean;
}

export interface VisitOut {
  id: string;
  number: string;
  customer_id: string;
  /** Empty when the customer's data was erased. */
  customer_name: string;
  /** Empty = unassigned (its professional left). */
  staff_id: string | null;
  /** Empty while unassigned. */
  staff_name: string;
  /** On the business's clock. */
  start: string;
  end: string;
  duration_minutes: number;
  status: 'pending' | 'confirmed' | 'in_progress' | 'completed' | 'cancelled' | 'no_show';
  /** Its status as the screens name it, in the language of the request. */
  status_label: string;
  source: 'counter' | 'phone' | 'online' | 'whatsapp';
  services: LineOut[];
  /** The services' names, joined. */
  service_names: string;
  /** The sum of its services' prices, in cents. */
  total: number;
  booked_by_customer: boolean;
  /** The sale that charged it; empty = not charged. */
  sale_id: string | null;
  /** The check open in the till (Sales) to charge it; empty = none. Charging again goes back to it. */
  order_id: string | null;
  recurring_id: string | null;
  /** How the repeating appointment it comes from stands: active, paused, finished (no dates left) or deleted (it no longer exists: only its appointments are kept); empty = it comes from none. */
  recurring_state: 'active' | 'paused' | 'finished' | 'deleted' | null;
  occurrence_date: string | null;
  notes: string;
  internal_notes: string;
}

export interface VisitPage {
  /** The rows of this page. */
  rows: VisitOut[];
  /** How many rows match, across every page. */
  total: number;
  /** The page size asked for. */
  limit: number;
  /** The rows skipped before this page. */
  offset: number;
}

export interface WindowOut {
  start: string;
  end: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** **How to call it:** ```js client.api.call('appointment.agenda.lanes', {...}) ``` With an API key: `GET /appointment/lanes` **In the manual:** - Book an appointment from the agenda (`APPOINTMENT-F01`) - Move an appointment or change its professional or services (`APPOINTMENT-F04`) - A professional leaves with upcoming appointments (`APPOINTMENT-F25`) - See the week's agenda (`APPOINTMENT-F27`) */
    'appointment.agenda.lanes': { input: LanesIn; output: LanesOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.bulk_create', {...}) ``` With an API key: `POST /appointment/appointments/bulk_create` **In the manual:** - Book several appointments at once (voucher or course) (`APPOINTMENT-F21`) */
    'appointment.appointment.bulk_create': { input: BulkCreateIn; output: AppointmentsOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.bulk_delete', {...}) ``` With an API key: `POST /appointment/appointments/bulk_delete` **In the manual:** - Delete an appointment (`APPOINTMENT-F11`) */
    'appointment.appointment.bulk_delete': { input: BulkDeleteIn; output: BulkDeletedOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.cancel', {...}) ``` With an API key: `POST /appointment/appointments/cancel` **In the manual:** - Cancel an appointment from the agenda (`APPOINTMENT-F05`) - The customer cancels or moves their own appointment (`APPOINTMENT-F06`) - Choose the slot by writing instead of tapping (`WHATSAPP_INBOX-F19`) - The customer asks for an appointment on WhatsApp (`WHATSAPP_INBOX-F21`) - The customer cancels or moves her appointment on WhatsApp (`WHATSAPP_INBOX-F22`) */
    'appointment.appointment.cancel': { input: CancelIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.charge', {...}) ``` With an API key: `POST /appointment/appointments/charge` **In the manual:** - Charge the appointment at the till (`APPOINTMENT-F17`) */
    'appointment.appointment.charge': { input: AppointmentRefIn; output: ChargeOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.complete', {...}) ``` With an API key: `POST /appointment/appointments/complete` **In the manual:** - Confirm a pending appointment (`APPOINTMENT-F03`) - Start the service (`APPOINTMENT-F07`) - Complete the appointment (`APPOINTMENT-F08`) */
    'appointment.appointment.complete': { input: AppointmentRefIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.confirm', {...}) ``` With an API key: `POST /appointment/appointments/confirm` **In the manual:** - Confirm a pending appointment (`APPOINTMENT-F03`) - Start the service (`APPOINTMENT-F07`) - Complete the appointment (`APPOINTMENT-F08`) */
    'appointment.appointment.confirm': { input: AppointmentRefIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.count_active_for_service', {...}) ``` With an API key: `GET /appointment/appointments/count_for_service` **In the manual:** - A service is archived with appointments or series that use it (`APPOINTMENT-F26`) */
    'appointment.appointment.count_active_for_service': { input: CountForServiceIn; output: CountOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.count_to_confirm', {}) ``` With an API key: `GET /appointment/appointments/count_to_confirm` **In the manual:** - Confirm a pending appointment (`APPOINTMENT-F03`) - Appointment booked by the customer (`APPOINTMENT-F18`) */
    'appointment.appointment.count_to_confirm': { input: Record<string, never>; output: CountOut };
    /** Books an appointment: a customer (by name, phone or email), one or more services (by name) and a professional (by name) at a wall-clock time of the business. Names, prices and lengths are frozen from the catalog. It is refused with its reason when the business is shut, the professional does not work then or is off, the time is blocked, or too far ahead; and when it overlaps another appointment of the professional, unless confirm_overlap is true. source is online or whatsapp when the customer books herself. **How to call it:** ```js client.api.call('appointment.appointment.create', {...}) ``` With an API key: `POST /appointment/appointments` **In the manual:** - Book an appointment from the agenda (`APPOINTMENT-F01`) - Appointment booked by the customer (`APPOINTMENT-F18`) - Choose the slot by writing instead of tapping (`WHATSAPP_INBOX-F19`) - The customer asks for an appointment on WhatsApp (`WHATSAPP_INBOX-F21`) - The customer cancels or moves her appointment on WhatsApp (`WHATSAPP_INBOX-F22`) */
    'appointment.appointment.create': { input: AppointmentCreateIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.delete', {...}) ``` With an API key: `POST /appointment/appointments/delete` **In the manual:** - Delete an appointment (`APPOINTMENT-F11`) */
    'appointment.appointment.delete': { input: AppointmentRefIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.get', {...}) ``` With an API key: `GET /appointment/appointments/detail` **In the manual:** - Move an appointment or change its professional or services (`APPOINTMENT-F04`) - See an appointment's history (`APPOINTMENT-F10`) - Change the notes or the contact details of an appointment (`APPOINTMENT-F22`) - Choose the slot by writing instead of tapping (`WHATSAPP_INBOX-F19`) - The customer asks for an appointment on WhatsApp (`WHATSAPP_INBOX-F21`) - The customer cancels or moves her appointment on WhatsApp (`WHATSAPP_INBOX-F22`) */
    'appointment.appointment.get': { input: AppointmentRefIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.history', {...}) ``` With an API key: `GET /appointment/appointments/history` **In the manual:** - See an appointment's history (`APPOINTMENT-F10`) */
    'appointment.appointment.history': { input: HistoryIn; output: HistoryPage };
    /** **How to call it:** ```js client.api.call('appointment.appointment.list', {...}) ``` With an API key: `GET /appointment/appointments` **In the manual:** - Book an appointment from the agenda (`APPOINTMENT-F01`) - See which times are still free (`APPOINTMENT-F02`) - Confirm a pending appointment (`APPOINTMENT-F03`) - Move an appointment or change its professional or services (`APPOINTMENT-F04`) - Cancel an appointment from the agenda (`APPOINTMENT-F05`) - The customer cancels or moves their own appointment (`APPOINTMENT-F06`) - Start the service (`APPOINTMENT-F07`) - Complete the appointment (`APPOINTMENT-F08`) - Mark that the customer did not show up (`APPOINTMENT-F09`) - See an appointment's history (`APPOINTMENT-F10`) - Delete an appointment (`APPOINTMENT-F11`) - See the week's agenda (`APPOINTMENT-F27`) */
    'appointment.appointment.list': { input: AppointmentListIn; output: AppointmentPage };
    /** **How to call it:** ```js client.api.call('appointment.appointment.list_for_customer', {...}) ``` With an API key: `GET /appointment/appointments/for_customer` **In the manual:** - See a customer's appointments on their card (`APPOINTMENT-F20`) - Choose the slot by writing instead of tapping (`WHATSAPP_INBOX-F19`) - The customer asks for an appointment on WhatsApp (`WHATSAPP_INBOX-F21`) - The customer cancels or moves her appointment on WhatsApp (`WHATSAPP_INBOX-F22`) */
    'appointment.appointment.list_for_customer': { input: ForCustomerIn; output: VisitPage };
    'appointment.appointment.list_to_confirm': { input: PageIn; output: AppointmentPage };
    /** **How to call it:** ```js client.api.call('appointment.appointment.mark_no_show', {...}) ``` With an API key: `POST /appointment/appointments/mark_no_show` **In the manual:** - Mark that the customer did not show up (`APPOINTMENT-F09`) */
    'appointment.appointment.mark_no_show': { input: AppointmentRefIn; output: AppointmentOut };
    /** The customer's own bookings and cancellations since ``data.since`` (the front desk's are not told: who gave or cancelled it knows), of the agenda the caller sees, the newest first. **How to call it:** ```js client.api.call('appointment.appointment.notices', {...}) ``` With an API key: `GET /appointment/appointments/notices` **In the manual:** - Get the system notice of a new or cancelled appointment (`APPOINTMENT-F28`) */
    'appointment.appointment.notices': { input: NoticesIn; output: NoticesOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.reschedule', {...}) ``` With an API key: `POST /appointment/appointments/reschedule` **In the manual:** - Move an appointment or change its professional or services (`APPOINTMENT-F04`) - The customer cancels or moves their own appointment (`APPOINTMENT-F06`) - Choose the slot by writing instead of tapping (`WHATSAPP_INBOX-F19`) - The customer asks for an appointment on WhatsApp (`WHATSAPP_INBOX-F21`) - The customer cancels or moves her appointment on WhatsApp (`WHATSAPP_INBOX-F22`) */
    'appointment.appointment.reschedule': { input: RescheduleIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.start', {...}) ``` With an API key: `POST /appointment/appointments/start` **In the manual:** - Confirm a pending appointment (`APPOINTMENT-F03`) - Start the service (`APPOINTMENT-F07`) - Complete the appointment (`APPOINTMENT-F08`) */
    'appointment.appointment.start': { input: AppointmentRefIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.appointment.update', {...}) ``` With an API key: `POST /appointment/appointments/update` **In the manual:** - Change the notes or the contact details of an appointment (`APPOINTMENT-F22`) */
    'appointment.appointment.update': { input: UpdateIn; output: AppointmentOut };
    /** **How to call it:** ```js client.api.call('appointment.availability.check', {...}) ``` With an API key: `GET /appointment/availability/check` **In the manual:** - See which times are still free (`APPOINTMENT-F02`) */
    'appointment.availability.check': { input: CheckIn; output: CheckOut };
    /** **How to call it:** ```js client.api.call('appointment.availability.slots', {...}) ``` With an API key: `GET /appointment/availability/slots` **In the manual:** - See which times are still free (`APPOINTMENT-F02`) - Appointment booked by the customer (`APPOINTMENT-F18`) - Choose the slot by writing instead of tapping (`WHATSAPP_INBOX-F19`) - The customer asks for an appointment on WhatsApp (`WHATSAPP_INBOX-F21`) - The customer cancels or moves her appointment on WhatsApp (`WHATSAPP_INBOX-F22`) */
    'appointment.availability.slots': { input: SlotsIn; output: SlotsOut };
    /** **How to call it:** ```js client.api.call('appointment.blocked_time.create', {...}) ``` With an API key: `POST /appointment/blocked_times` **In the manual:** - Block time in the agenda (`APPOINTMENT-F16`) */
    'appointment.blocked_time.create': { input: BlockedTimeCreateIn; output: BlockedTimeOut };
    /** Removes a blocked period, whose id appointment.blocked_time.list gives: its time can be booked again. A period that repeats goes from the day chosen on when the scope is «following». **How to call it:** ```js client.api.call('appointment.blocked_time.delete', {...}) ``` With an API key: `POST /appointment/blocked_times/delete` **In the manual:** - Block time in the agenda (`APPOINTMENT-F16`) */
    'appointment.blocked_time.delete': { input: BlockedTimeDeleteIn; output: DeletedOut };
    /** **How to call it:** ```js client.api.call('appointment.blocked_time.list', {...}) ``` With an API key: `GET /appointment/blocked_times` **In the manual:** - Block time in the agenda (`APPOINTMENT-F16`) */
    'appointment.blocked_time.list': { input: BlockedTimeListIn; output: BlockedTimePage };
    /** **How to call it:** ```js client.api.call('appointment.blocked_time.update', {...}) ``` With an API key: `POST /appointment/blocked_times/update` **In the manual:** - Block time in the agenda (`APPOINTMENT-F16`) */
    'appointment.blocked_time.update': { input: BlockedTimeUpdateIn; output: BlockedTimeOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.activate', {...}) ``` With an API key: `POST /appointment/recurring/activate` **In the manual:** - Pause, reactivate or delete a series (`APPOINTMENT-F15`) */
    'appointment.recurring.activate': { input: RecurringRefIn; output: RecurringOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.create', {...}) ``` With an API key: `POST /appointment/recurring` **In the manual:** - Create a repeating appointment (`APPOINTMENT-F12`) - Book the appointments of a series (`APPOINTMENT-F13`) */
    'appointment.recurring.create': { input: RecurringCreateIn; output: MaterializeOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.deactivate', {...}) ``` With an API key: `POST /appointment/recurring/deactivate` **In the manual:** - Pause, reactivate or delete a series (`APPOINTMENT-F15`) */
    'appointment.recurring.deactivate': { input: RecurringRefIn; output: RecurringOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.delete', {...}) ``` With an API key: `POST /appointment/recurring/delete` **In the manual:** - Pause, reactivate or delete a series (`APPOINTMENT-F15`) */
    'appointment.recurring.delete': { input: RecurringRefIn; output: RecurringDeletedOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.get', {...}) ``` With an API key: `GET /appointment/recurring/detail` **In the manual:** - Edit a series from this appointment on (`APPOINTMENT-F14`) */
    'appointment.recurring.get': { input: RecurringGetIn; output: RecurringDetailOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.list', {...}) ``` With an API key: `GET /appointment/recurring` **In the manual:** - Create a repeating appointment (`APPOINTMENT-F12`) - Book the appointments of a series (`APPOINTMENT-F13`) - Edit a series from this appointment on (`APPOINTMENT-F14`) - Pause, reactivate or delete a series (`APPOINTMENT-F15`) */
    'appointment.recurring.list': { input: RecurringListIn; output: RecurringPage };
    /** **How to call it:** ```js client.api.call('appointment.recurring.materialize', {...}) ``` With an API key: `POST /appointment/recurring/materialize` **In the manual:** - Book the appointments of a series (`APPOINTMENT-F13`) */
    'appointment.recurring.materialize': { input: MaterializeIn; output: MaterializeOut };
    /** **How to call it:** ```js client.api.call('appointment.recurring.update', {...}) ``` With an API key: `POST /appointment/recurring/update` **In the manual:** - Edit a series from this appointment on (`APPOINTMENT-F14`) */
    'appointment.recurring.update': { input: RecurringUpdateIn; output: RecurringUpdatedOut };
    /** **How to call it:** ```js client.api.call('appointment.settings.get', {}) ``` With an API key: `GET /appointment/settings` **In the manual:** - Adjust the booking rules (`APPOINTMENT-F19`) - Decide whether WhatsApp bookings confirm by themselves (`WHATSAPP_INBOX-F16`) */
    'appointment.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** **How to call it:** ```js client.api.call('appointment.settings.update', {...}) ``` With an API key: `POST /appointment/settings` **In the manual:** - Adjust the booking rules (`APPOINTMENT-F19`) - Decide whether WhatsApp bookings confirm by themselves (`WHATSAPP_INBOX-F16`) */
    'appointment.settings.update': { input: SettingsIn; output: SettingsOut };
  }
}
